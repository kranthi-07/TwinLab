/**
 * Zero-dependency QR Code Matrix & SVG Generator (ISO/IEC 18004)
 * Supports Byte mode, ECC Level M, Versions 1..6 (up to 106 bytes).
 */

// GF(256) with primitive polynomial 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
        GF_EXP[i] = x;
        GF_LOG[x] = i;
        x <<= 1;
        if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
        GF_EXP[i] = GF_EXP[i - 255];
    }
})();

function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(deg) {
    let poly = [1];
    for (let i = 0; i < deg; i++) {
        const next = new Array(poly.length + 1).fill(0);
        const factor = GF_EXP[i];
        for (let j = 0; j < poly.length; j++) {
            next[j] ^= poly[j];
            next[j + 1] ^= gfMul(poly[j], factor);
        }
        poly = next;
    }
    return poly;
}

function rsComputeEcc(data, eccLen) {
    const gen = rsGeneratorPoly(eccLen);
    const res = new Uint8Array(data.length + eccLen);
    res.set(data, 0);
    for (let i = 0; i < data.length; i++) {
        const coef = res[i];
        if (coef !== 0) {
            for (let j = 0; j < gen.length; j++) {
                res[i + j] ^= gfMul(gen[j], coef);
            }
        }
    }
    return res.slice(data.length);
}

// ECC Level M table for Versions 1..6:
// [version, size, dataCodewords, blocks, eccPerBlock, alignmentCenters]
const VERSION_SPECS = [
    null,
    { version: 1, size: 21, dataCw: 16, blocks: 1, eccPerBlock: 10, align: [] },
    { version: 2, size: 25, dataCw: 28, blocks: 1, eccPerBlock: 16, align: [6, 18] },
    { version: 3, size: 29, dataCw: 44, blocks: 1, eccPerBlock: 26, align: [6, 22] },
    { version: 4, size: 33, dataCw: 64, blocks: 2, eccPerBlock: 18, align: [6, 26] },
    { version: 5, size: 37, dataCw: 86, blocks: 2, eccPerBlock: 24, align: [6, 30] },
    { version: 6, size: 41, dataCw: 108, blocks: 4, eccPerBlock: 16, align: [6, 34] },
];

function encodeByteData(bytes, spec) {
    const bits = [];
    const pushBits = (val, len) => {
        for (let i = len - 1; i >= 0; i--) {
            bits.push((val >> i) & 1);
        }
    };

    // Mode indicator: Byte = 0100
    pushBits(0b0100, 4);
    // Character count (8 bits for versions 1..9)
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);

    const totalBits = spec.dataCw * 8;
    // Terminator (up to 4 zero bits)
    const termLen = Math.min(4, totalBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);

    // Pad to byte boundary
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
        let byte = 0;
        for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
        codewords.push(byte);
    }

    // Pad codewords 0xEC, 0x11
    let padIdx = 0;
    while (codewords.length < spec.dataCw) {
        codewords.push(padIdx % 2 === 0 ? 0xec : 0x11);
        padIdx++;
    }

    // Split into blocks & compute ECC
    const blockSize = Math.floor(spec.dataCw / spec.blocks);
    const dataBlocks = [];
    const eccBlocks = [];
    for (let b = 0; b < spec.blocks; b++) {
        const slice = codewords.slice(b * blockSize, (b + 1) * blockSize);
        dataBlocks.push(slice);
        eccBlocks.push(Array.from(rsComputeEcc(slice, spec.eccPerBlock)));
    }

    // Interleave data then ECC
    const finalBytes = [];
    for (let i = 0; i < blockSize; i++) {
        for (let b = 0; b < spec.blocks; b++) finalBytes.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < spec.eccPerBlock; i++) {
        for (let b = 0; b < spec.blocks; b++) finalBytes.push(eccBlocks[b][i]);
    }
    return finalBytes;
}

function buildMatrix(spec, finalBytes) {
    const n = spec.size;
    // -1 = unset, 0 = light, 1 = dark
    const modules = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
    const isFunc = Array.from({ length: n }, () => new Uint8Array(n));

    const setFunc = (r, c, val) => {
        if (r < 0 || r >= n || c < 0 || c >= n) return;
        modules[r][c] = val ? 1 : 0;
        isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
        for (let dr = -1; dr <= 7; dr++) {
            for (let dc = -1; dc <= 7; dc++) {
                const r = r0 + dr;
                const c = c0 + dc;
                if (r < 0 || r >= n || c < 0 || c >= n) continue;
                const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
                const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
                const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
                setFunc(r, c, inOuter && (onBorder || inInner));
            }
        }
    };

    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    // Timing patterns
    for (let i = 8; i < n - 8; i++) {
        const bit = i % 2 === 0;
        if (!isFunc[6][i]) setFunc(6, i, bit);
        if (!isFunc[i][6]) setFunc(i, 6, bit);
    }

    // Alignment patterns
    for (const ar of spec.align) {
        for (const ac of spec.align) {
            if (isFunc[ar][ac]) continue;
            for (let dr = -2; dr <= 2; dr++) {
                for (let dc = -2; dc <= 2; dc++) {
                    const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
                    setFunc(ar + dr, ac + dc, dark);
                }
            }
        }
    }

    // Reserve format info areas + dark module
    for (let i = 0; i < 9; i++) {
        if (!isFunc[8][i]) setFunc(8, i, false);
        if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    for (let i = 0; i < 8; i++) {
        setFunc(8, n - 1 - i, false);
        setFunc(n - 1 - i, 8, false);
    }
    setFunc(n - 8, 8, true); // Dark module

    // Place data bits in zig-zag
    const dataBits = [];
    for (const b of finalBytes) {
        for (let i = 7; i >= 0; i--) dataBits.push((b >> i) & 1);
    }

    let bitIdx = 0;
    let upward = true;
    for (let col = n - 1; col >= 1; col -= 2) {
        if (col === 6) col = 5;
        for (let step = 0; step < n; step++) {
            const row = upward ? n - 1 - step : step;
            for (let dx = 0; dx < 2; dx++) {
                const c = col - dx;
                if (!isFunc[row][c]) {
                    modules[row][c] = bitIdx < dataBits.length ? dataBits[bitIdx++] : 0;
                }
            }
        }
        upward = !upward;
    }

    return { modules, isFunc };
}

const MASK_FNS = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function computeFormatBits(maskIdx) {
    // ECC Level M = 00
    const data = (0b00 << 3) | maskIdx;
    let rem = data << 10;
    const gen = 0b10100110111;
    for (let i = 14; i >= 10; i--) {
        if ((rem >> i) & 1) rem ^= gen << (i - 10);
    }
    return ((data << 10) | rem) ^ 0b101010000010010;
}

function applyMaskAndFormat(modules, isFunc, n, maskIdx) {
    const grid = modules.map((row, r) =>
        Array.from(row, (val, c) => (isFunc[r][c] ? val : MASK_FNS[maskIdx](r, c) ? val ^ 1 : val))
    );

    const fmt = computeFormatBits(maskIdx);
    // ISO/IEC 18004: MSB (bit 14) starts at (8,0) and (n-1,8); LSB (bit 0) ends at (0,8) and (8,n-1)
    for (let i = 0; i < 6; i++) {
        const bit = (fmt >> (14 - i)) & 1;
        grid[8][i] = bit;
        grid[n - 1 - i][8] = bit;
    }
    grid[8][7] = (fmt >> 8) & 1;
    grid[n - 7][8] = (fmt >> 8) & 1;
    grid[8][8] = (fmt >> 7) & 1;
    grid[8][n - 8] = (fmt >> 7) & 1;
    grid[7][8] = (fmt >> 6) & 1;
    grid[8][n - 7] = (fmt >> 6) & 1;
    for (let i = 9; i < 15; i++) {
        const bit = (fmt >> (14 - i)) & 1;
        grid[14 - i][8] = bit;
        grid[8][n - 15 + i] = bit;
    }
    return grid;
}

function scorePenalty(grid, n) {
    let penalty = 0;
    for (let r = 0; r < n; r++) {
        let run = 1;
        for (let c = 1; c < n; c++) {
            if (grid[r][c] === grid[r][c - 1]) run++;
            else {
                if (run >= 5) penalty += 3 + (run - 5);
                run = 1;
            }
        }
        if (run >= 5) penalty += 3 + (run - 5);
    }
    for (let c = 0; c < n; c++) {
        let run = 1;
        for (let r = 1; r < n; r++) {
            if (grid[r][c] === grid[r - 1][c]) run++;
            else {
                if (run >= 5) penalty += 3 + (run - 5);
                run = 1;
            }
        }
        if (run >= 5) penalty += 3 + (run - 5);
    }
    for (let r = 0; r < n - 1; r++) {
        for (let c = 0; c < n - 1; c++) {
            const v = grid[r][c];
            if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
                penalty += 3;
            }
        }
    }
    return penalty;
}

export function generateQrMatrix(text) {
    const bytes = new TextEncoder().encode(String(text || ""));
    let spec = null;
    for (let v = 1; v < VERSION_SPECS.length; v++) {
        // 2 bytes overhead for mode + length + terminator
        if (bytes.length <= VERSION_SPECS[v].dataCw - 2) {
            spec = VERSION_SPECS[v];
            break;
        }
    }
    if (!spec) {
        spec = VERSION_SPECS[VERSION_SPECS.length - 1];
    }
    const finalBytes = encodeByteData(bytes.slice(0, spec.dataCw - 2), spec);
    const { modules, isFunc } = buildMatrix(spec, finalBytes);

    let bestGrid = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
        const candidate = applyMaskAndFormat(modules, isFunc, spec.size, m);
        const s = scorePenalty(candidate, spec.size);
        if (s < bestScore) {
            bestScore = s;
            bestGrid = candidate;
        }
    }
    return bestGrid;
}
