#!/usr/bin/env node
// Ports patch markers (//Name lines and /*Name*/ comments) from one firmware file to the next.
//
//   node tools/port_markers.js <oldFW.js> <newFW.js> <newVersion> [--write]
//   node tools/port_markers.js Firmware/FW_1.32.js Firmware/FW_1.33.js 1.33 --write
//
// How it works:
//   1. The old file is run through Prettier so its formatting matches the new file's style.
//   2. Every marker is pulled out and remembered by the code that surrounds it (whitespace-free, so
//      line wrapping can't affect it).
//   3. The same surrounding code is located in the new file and the marker is inserted there.
//      The new file's text is never reformatted, only the markers are added.
// Without --write it only prints the report. Markers that can't be placed uniquely are listed for
// manual porting.

const fs = require('fs');
const { execSync } = require('child_process');

const [oldPath, newPath, newVersion, ...flags] = process.argv.slice(2);
if (!oldPath || !newPath || !newVersion) {
    console.error('Usage: node tools/port_markers.js <oldFW.js> <newFW.js> <newVersion> [--write]');
    process.exit(1);
}
const WRITE = flags.includes('--write');

// A marker is any whole-line // comment, or /*Name*/ where Name is <Patch>Insert|Begin|End_<Thing>.
const LINE_MARKER = /^(\s*)(\/\/.*?)\s*$/;
const STAR_MARKER = /\/\*[A-Za-z]+(?:Insert|Begin|End)_\w+\*\//g;
const VERSION_HEADER = /^\/\/\d+(?:\.\d+)+$/;
const CONTEXT_SIZES = [300, 150, 80, 40];

const prettify = src => execSync('npx --yes prettier@3 --single-quote --trailing-comma none --stdin-filepath fw.js', {
    input: src, encoding: 'utf8', maxBuffer: 1 << 28
});

// Old file: split into whitespace-free code plus a list of markers anchored by position in that code.
function extractMarkers(src) {
    let code = '';
    const markers = [];
    const lines = src.split(/\r?\n/);
    lines.forEach((line, i) => {
        const lm = line.match(LINE_MARKER);
        if (lm) {
            const text = VERSION_HEADER.test(lm[2]) ? `//${newVersion}` : lm[2];
            markers.push({ kind: 'line', text, pos: code.length, oldLine: i + 1 });
            return;
        }
        const parts = [];
        let last = 0, m;
        STAR_MARKER.lastIndex = 0;
        while ((m = STAR_MARKER.exec(line))) {
            parts.push({ code: line.slice(last, m.index), comment: m[0] });
            last = m.index + m[0].length;
        }
        if (!parts.length) { code += line.replace(/\s+/g, ''); return; }
        const tail = line.slice(last);
        const ownLine = !parts.some(p => p.code.trim()) && !tail.trim();
        let seenCode = false;
        parts.forEach((p, k) => {
            code += p.code.replace(/\s+/g, '');
            if (p.code.trim()) seenCode = true;
            const next = k + 1 < parts.length ? parts[k + 1].code : tail;
            markers.push({
                kind: ownLine ? 'line' : seenCode ? 'afterCode' : 'beforeCode',
                text: p.comment,
                spaceBefore: /\s$/.test(p.code),
                spaceAfter: /^\s/.test(next),
                pos: code.length,
                oldLine: i + 1
            });
        });
        code += tail.replace(/\s+/g, '');
    });
    return { code, markers };
}

// New file: whitespace-free code plus a map from each code char back to its offset in the real text.
function compact(src) {
    const map = [];
    let code = '';
    for (let i = 0; i < src.length; i++) {
        if (/\s/.test(src[i])) continue;
        code += src[i];
        map.push(i);
    }
    return { code, map };
}

// Returns { at, how } where `at` is an index into the new compact code, or null.
function locate(oldCode, pos, newCode) {
    const unique = (needle) => {
        const i = newCode.indexOf(needle);
        return i !== -1 && i === newCode.lastIndexOf(needle) ? i : -1;
    };
    for (const n of CONTEXT_SIZES) {
        const before = oldCode.slice(Math.max(0, pos - n), pos), after = oldCode.slice(pos, pos + n);
        const i = unique(before + after);
        if (i !== -1) return { at: i + before.length, how: n === CONTEXT_SIZES[0] ? 'exact' : `ctx${n}` };
    }
    // The code on one side was edited: fall back to a single side and flag it for review.
    for (const n of [150, 80, 40]) {
        const after = oldCode.slice(pos, pos + n);
        if (after.length === n) { const i = unique(after); if (i !== -1) return { at: i, how: 'REVIEW:after-only' }; }
        const before = oldCode.slice(Math.max(0, pos - n), pos);
        if (before.length === n) { const i = unique(before); if (i !== -1) return { at: i + n, how: 'REVIEW:before-only' }; }
    }
    return null;
}

const oldSrc = prettify(fs.readFileSync(oldPath, 'utf8'));
const newSrc = fs.readFileSync(newPath, 'utf8').replace(/\r\n/g, '\n');
const stray = newSrc.match(STAR_MARKER) || [];
if (stray.length || /^\s*\/\/(?!\s*$)/m.test(newSrc.replace(/atob\([^)]*\)/g, '')))
    console.warn('WARNING: new file already contains comments; contexts may be off. Check the result.');

const { code: oldCode, markers } = extractMarkers(oldSrc);
const { code: newCode, map } = compact(newSrc);
const lineOf = off => newSrc.slice(0, off).split('\n').length;

const inserts = [], failed = [];
markers.forEach((mk, order) => {
    const hit = locate(oldCode, mk.pos, newCode);
    if (!hit) return failed.push(mk);
    const next = hit.at < map.length ? map[hit.at] : newSrc.length;
    let offset, text, note = hit.how;
    if (mk.kind === 'afterCode' && hit.at > 0) {
        offset = map[hit.at - 1] + 1;
        text = (mk.spaceBefore ? ' ' : '') + mk.text;
    } else if (mk.kind === 'line' && mk.text.startsWith('/*') && hit.at > 0 && newSrc.slice(newSrc.lastIndexOf('\n', next - 1) + 1, next).trim()) {
        // Own-line /* */ marker whose neighbours now share a line (e.g. inside a one-line array): keep it inline.
        offset = map[hit.at - 1] + 1;
        text = ' ' + mk.text;
    } else if (mk.kind === 'beforeCode') {
        offset = next;
        text = mk.text + (mk.spaceAfter ? ' ' : '');
    } else {
        const ls = newSrc.lastIndexOf('\n', next - 1) + 1;
        const indent = newSrc.slice(ls).match(/^[ \t]*/)[0];
        if (newSrc.slice(ls, next).trim()) note = 'REVIEW:mid-line // marker put above the line';
        offset = ls;
        text = indent + mk.text + '\n';
    }
    inserts.push({ offset, order, text, mk, note, newLine: lineOf(offset) });
});

// Insert from the end of the file so offsets stay valid; same offset keeps the original marker order.
inserts.sort((a, b) => a.offset - b.offset || a.order - b.order);
let out = '', cursor = 0;
for (const ins of inserts) { out += newSrc.slice(cursor, ins.offset) + ins.text; cursor = ins.offset; }
out += newSrc.slice(cursor);

// Report
const name = t => t.replace(/^\/\/\s*|^\/\*|\*\/$/g, '').trim();
console.log(`Markers in ${oldPath}: ${markers.length}   placed: ${inserts.length}   not placed: ${failed.length}\n`);
inserts.forEach(i => console.log(`${String(i.mk.oldLine).padStart(5)} -> ${String(i.newLine).padStart(5)}  ${i.note.padEnd(18)} ${name(i.mk.text)}`));
let lastLine = 0, ordered = true;
inserts.slice().sort((a, b) => a.order - b.order).forEach(i => { if (i.newLine < lastLine) ordered = false; lastLine = i.newLine; });
if (!ordered) console.warn('\nWARNING: some markers landed in a different order than in the old file. Review.');
if (failed.length) {
    console.log('\nCould not place (port by hand):');
    failed.forEach(f => console.log(`  old line ${f.oldLine} (normalized): ${name(f.text)}`));
}
const review = inserts.filter(i => /REVIEW|mid-line/.test(i.note));
if (review.length) console.log(`\n${review.length} placement(s) need review (see notes above).`);

try { new (require('vm').Script)(out); } catch (e) { console.warn('\nWARNING: result has a syntax error: ' + e.message); }
if (WRITE) { fs.writeFileSync(newPath, out); console.log(`\nWrote ${newPath}`); }
else console.log('\nDry run. Re-run with --write to modify the new file.');
