#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { TextDecoder } = require('node:util');

const root = path.resolve(__dirname, '..');
const extensions = new Set(['.js', '.cjs', '.mjs', '.html', '.css', '.sql', '.md', '.toml', '.json', '.py', '.svg', '.txt']);
const cp1252 = new Map([
  [0x20ac, 0x80], [0x201a, 0x82], [0x0192, 0x83], [0x201e, 0x84], [0x2026, 0x85], [0x2020, 0x86], [0x2021, 0x87],
  [0x02c6, 0x88], [0x2030, 0x89], [0x0160, 0x8a], [0x2039, 0x8b], [0x0152, 0x8c], [0x017d, 0x8e], [0x2018, 0x91],
  [0x2019, 0x92], [0x201c, 0x93], [0x201d, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97], [0x02dc, 0x98],
  [0x2122, 0x99], [0x0161, 0x9a], [0x203a, 0x9b], [0x0153, 0x9c], [0x017e, 0x9e], [0x0178, 0x9f]
]);
const decoder = new TextDecoder('utf-8', { fatal: true });

function suspiciousCount(text) {
  return (text.match(/\u00c3[\u0080-\u00bf\u00c0-\u00ff]|\u00c2[\u0080-\u00bf\u00c0-\u00ff]|\u00e2[\u0080-\u00bf\u20ac\u201a-\u2122]{1,2}|\u00ef\u00bb\u00bf|\u00f0\u0178/g) || []).length
    + (text.match(/\ufffd/g) || []).length;
}

function toByte(code) {
  if (code <= 0x7f || (code >= 0xa0 && code <= 0xff)) return code;
  return cp1252.get(code);
}

function decodeCandidate(value) {
  const bytes = [];
  for (const char of value) {
    const byte = toByte(char.codePointAt(0));
    if (byte === undefined) return null;
    bytes.push(byte);
  }
  try { return decoder.decode(Uint8Array.from(bytes)); } catch { return null; }
}

function repair(text) {
  let current = text;
  let replacements = 0;
  for (let pass = 0; pass < 8; pass++) {
    const chars = Array.from(current);
    const output = [];
    let changed = 0;
    for (let i = 0; i < chars.length;) {
      let best = null;
      let bestLength = 0;
      if ([0x00c3, 0x00c2, 0x00e2, 0x00ef, 0x00f0].includes(chars[i].codePointAt(0))) {
        for (let length = 2; length <= Math.min(10, chars.length - i); length++) {
          const original = chars.slice(i, i + length).join('');
          const candidate = decodeCandidate(original);
          if (candidate !== null && suspiciousCount(candidate) < suspiciousCount(original)) {
            if (best === null || suspiciousCount(candidate) < suspiciousCount(best) || (suspiciousCount(candidate) === suspiciousCount(best) && candidate.length < best.length)) {
              best = candidate;
              bestLength = length;
            }
          }
        }
      }
      if (best !== null) {
        output.push(best);
        i += bestLength;
        changed++;
      } else {
        output.push(chars[i++]);
      }
    }
    if (!changed) break;
    current = output.join('');
    replacements += changed;
  }
  return { text: current, replacements };
}

function walk(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== '.git' && entry.name !== 'node_modules') files.push(...walk(absolute));
    } else if (extensions.has(path.extname(entry.name).toLowerCase())) files.push(absolute);
  }
  return files;
}

function scanAndRepair(write = false) {
  const findings = [];
  for (const file of walk(root)) {
    const bytes = fs.readFileSync(file);
    let source;
    try { source = decoder.decode(bytes); } catch {
      findings.push({ file, error: 'invalid UTF-8 byte sequence; not modified' });
      continue;
    }
    const result = repair(source);
    if (result.replacements) {
      findings.push({ file, replacements: result.replacements, before: suspiciousCount(source), after: suspiciousCount(result.text) });
      if (write) fs.writeFileSync(file, result.text, 'utf8');
    }
  }
  return findings;
}

if (require.main === module) {
  const write = process.argv.includes('--write');
  const findings = scanAndRepair(write);
  for (const item of findings) console.log(JSON.stringify({ file: path.relative(root, item.file), ...item }));
  console.log(JSON.stringify({ mode: write ? 'write' : 'dry-run', affectedFiles: findings.filter(item => item.replacements).length, invalidUtf8Files: findings.filter(item => item.error).length }));
  if (findings.some(item => item.error)) process.exitCode = 1;
}

module.exports = { repair, suspiciousCount, scanAndRepair };
