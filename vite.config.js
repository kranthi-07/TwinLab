import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

function getLanIps() {
  const nets = os.networkInterfaces()
  const list = []
  for (const [name, addrs] of Object.entries(nets)) {
    if (!addrs) continue
    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) {
        const lower = name.toLowerCase()
        let score = 0
        if (lower.includes('wi-fi') || lower.includes('wifi') || lower.includes('wlan')) score += 50
        else if (lower.includes('ethernet')) score += 30
        if (lower.includes('vethernet') || lower.includes('virtual') || lower.includes('wsl') || lower.includes('vmware') || lower.includes('vbox')) score -= 40
        if (addr.address.startsWith('192.168.')) score += 20
        else if (addr.address.startsWith('10.')) score += 10
        list.push({ name, address: addr.address, score })
      }
    }
  }
  list.sort((a, b) => b.score - a.score)
  return list.map(({ name, address }) => ({ name, address }))
}

function twinlabWifiRelayPlugin() {
  const sessions = new Map()

  const getSession = (id) => {
    if (!sessions.has(id)) {
      sessions.set(id, {
        hosts: new Set(),
        mobiles: new Set(),
        latestState: null,
      })
    }
    return sessions.get(id)
  }

  const sendSse = (res, event, data) => {
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
    } catch {
      // client disconnected
    }
  }

  const broadcastPeers = (session) => {
    const counts = { hosts: session.hosts.size, mobiles: session.mobiles.size }
    for (const res of session.hosts) sendSse(res, 'peers', counts)
    for (const res of session.mobiles) sendSse(res, 'peers', counts)
  }

  return {
    name: 'twinlab-wifi-relay',
    configureServer(server) {
      const keepAlive = setInterval(() => {
        for (const session of sessions.values()) {
          for (const res of session.hosts) {
            try { res.write(': ping\n\n') } catch {}
          }
          for (const res of session.mobiles) {
            try { res.write(': ping\n\n') } catch {}
          }
        }
      }, 15000)

      server.httpServer?.on('close', () => clearInterval(keepAlive))

      server.middlewares.use('/downloads/TwinLab-X-Setup-3.0.0.exe', (req, res, next) => {
        const exePath = path.resolve(process.cwd(), 'release', 'TwinLab X Setup 3.0.0.exe')
        if (!fs.existsSync(exePath)) return next()
        const stat = fs.statSync(exePath)
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/octet-stream')
        res.setHeader('Content-Length', stat.size)
        res.setHeader('Content-Disposition', 'attachment; filename="TwinLab X Setup 3.0.0.exe"')
        if (req.method === 'HEAD') {
          res.end()
          return
        }
        fs.createReadStream(exePath).pipe(res)
      })

      server.middlewares.use('/api/wifi-remote', (req, res, next) => {
        const reqUrl = new URL(req.url || '/', 'http://localhost')

        if (req.method === 'OPTIONS') {
          res.statusCode = 204
          res.setHeader('Access-Control-Allow-Origin', '*')
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
          res.end()
          return
        }

        if (req.method === 'GET' && reqUrl.pathname === '/info') {
          const ips = getLanIps()
          const hostHeader = req.headers.host || ''
          const portMatch = hostHeader.match(/:(\d+)$/)
          const port = portMatch ? Number(portMatch[1]) : 5174
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Access-Control-Allow-Origin', '*')
          res.end(JSON.stringify({
            ok: true,
            ips,
            primaryIp: ips[0]?.address || 'localhost',
            port,
          }))
          return
        }

        if (req.method === 'GET' && reqUrl.pathname === '/events') {
          const sessionId = (reqUrl.searchParams.get('session') || 'default').slice(0, 64)
          const role = reqUrl.searchParams.get('role') === 'host' ? 'host' : 'mobile'
          const session = getSession(sessionId)

          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'Access-Control-Allow-Origin': '*',
          })

          if (role === 'host') session.hosts.add(res)
          else session.mobiles.add(res)

          sendSse(res, 'connected', { sessionId, role })
          if (role === 'mobile' && session.latestState) {
            sendSse(res, 'state', session.latestState)
          }
          broadcastPeers(session)

          req.on('close', () => {
            session.hosts.delete(res)
            session.mobiles.delete(res)
            broadcastPeers(session)
            if (session.hosts.size === 0 && session.mobiles.size === 0) {
              sessions.delete(sessionId)
            }
          })
          return
        }

        if (req.method === 'POST' && reqUrl.pathname === '/send') {
          let raw = ''
          req.on('data', (chunk) => {
            raw += chunk
            if (raw.length > 512 * 1024) req.destroy()
          })
          req.on('end', () => {
            try {
              const msg = JSON.parse(raw || '{}')
              const sessionId = String(msg.session || 'default').slice(0, 64)
              const session = getSession(sessionId)
              const type = msg.type || 'command'
              const payload = msg.payload ?? {}

              let delivered = 0
              if (type === 'state') {
                session.latestState = payload
                for (const client of session.mobiles) {
                  sendSse(client, 'state', payload)
                  delivered++
                }
              } else if (type === 'web_response') {
                for (const client of session.mobiles) {
                  sendSse(client, 'web_response', payload)
                  delivered++
                }
              } else {
                for (const host of session.hosts) {
                  sendSse(host, 'command', { type, payload, ts: Date.now() })
                  delivered++
                }
              }

              res.statusCode = 200
              res.setHeader('Content-Type', 'application/json')
              res.setHeader('Access-Control-Allow-Origin', '*')
              res.end(JSON.stringify({ ok: true, delivered }))
            } catch (err) {
              res.statusCode = 400
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ ok: false, error: err?.message || 'Invalid JSON' }))
            }
          })
          return
        }

        next()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), twinlabWifiRelayPlugin()],
  server: {
    port: 5174,
    host: true
  },
  build: {
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('three')) return 'vendor-three';
            if (id.includes('framer-motion')) return 'vendor-motion';
            if (id.includes('firebase')) return 'vendor-firebase';
            if (id.includes('react-dom') || id.includes('react')) return 'vendor-react';
            return 'vendor-misc';
          }
          if (id.includes('src/simulation/')) return 'sim-engine';
          if (id.includes('src/data/')) return 'chunk-catalog-data';
          if (id.includes('src/components/workspace/components/')) return 'chunk-workspace-parts';
          if (id.includes('src/components/workspace/RightSidebar/')) return 'chunk-workspace-sidebars';
          if (id.includes('src/components/workspace/LeftSidebar/')) return 'chunk-workspace-sidebars';
          if (id.includes('src/components/workspace/TopFloatingBar/')) return 'chunk-workspace-ui';
          if (id.includes('src/pages/workspace/')) return 'chunk-workspace';
          if (id.includes('src/pages/learn/')) return 'chunk-learn';
        }
      }
    }
  }
})
