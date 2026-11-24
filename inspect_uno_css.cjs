const fs = require('fs');
const content = fs.readFileSync('src/components/workspace/components/McuBoard.css', 'utf8');
const lines = content.split('\n');
const unoIdx = lines.findIndex(l => l.includes('.arduino-uno-board'));
console.log(lines.slice(unoIdx, unoIdx + 60).join('\n'));
