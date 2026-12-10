// js/core/lexer.js
// مُحلِّل لغوي مشترك لـ Python و JavaScript — يدعم المسافة البادئة (Python) والأقواس المعقوفة (JS)

const PY_KEYWORDS = new Set([
  'if','elif','else','while','for','in','def','return','break','continue','and','or','not',
  'True','False','None','pass','import','from','as','is','lambda','class','global','nonlocal',
  'try','except','finally','with','yield','del','assert','raise','elif'
]);

const JS_KEYWORDS = new Set([
  'if','else','while','for','of','function','return','break','continue','const','let','var',
  'new','class','try','catch','finally','throw','switch','case','default','do','typeof',
  'instanceof','null','undefined','true','false','async','await','yield','delete','void','in'
]);

const MULTI_OPS = ['===','!==','**=','//=','<<=','>>=','&&','||','==','!=','<=','>=','+=','-=','*=','/=','%=','**','//','=>','->','<<','>>','++','--'];

const SINGLE_OPS = new Set(['+','-','*','/','%','=','<','>','!','&','|','^','~','?','.',',',';',':','(',')','[',']','{','}']);

function isDigit(c){ return c >= '0' && c <= '9'; }
function isIdentStart(c){ return /[A-Za-z_$]/.test(c); }
function isIdentPart(c){ return /[A-Za-z0-9_$]/.test(c); }

/**
 * يحوّل نص الكود إلى قائمة رموز (tokens).
 * @param {string} src
 * @param {'python'|'javascript'} lang
 */
export function tokenize(src, lang = 'python') {
  const toks = [];
  let text = String(src).replace(/\r\n?/g, '\n');

  if (lang === 'javascript') {
    text = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  }

  const lines = text.split('\n');
  const indents = [0];
  let depth = 0;

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const line = lines[i];

    if (lang === 'python') {
      const withoutIndent = line.replace(/^[ \t]+/, '');
      const blank = withoutIndent.trim() === '' || withoutIndent.trim().startsWith('#');
      if (depth === 0) {
        const indent = line.length - withoutIndent.length;
        if (!blank) {
          const cur = indents[indents.length - 1];
          if (indent > cur) {
            indents.push(indent);
            toks.push({ type: 'indent', line: lineNo, text: '' });
          } else if (indent < cur) {
            while (indents.length > 1 && indents[indents.length - 1] > indent) {
              indents.pop();
              toks.push({ type: 'dedent', line: lineNo, text: '' });
            }
          }
        }
      }
      if (blank) continue;
    } else {
      const t = line.trim();
      if (t === '' || t.startsWith('//')) continue;
    }

    scanLine(line, lineNo, lang, toks, depth);
  }

  toks.push({ type: 'eof', line: lines.length, text: '' });
  return toks;
}

function scanLine(line, lineNo, lang, toks, depthIn) {
  let depth = depthIn;
  let i = 0;

  while (i < line.length) {
    const c = line[i];

    if (c === ' ' || c === '\t') { i++; continue; }

    if (lang === 'python' && c === '#') break;
    if (lang === 'javascript' && c === '/' && line[i + 1] === '/') break;

    // أرقام
    if (isDigit(c) || (c === '.' && isDigit(line[i + 1]) && lang === 'javascript')) {
      let j = i;
      while (j < line.length && /[0-9]/.test(line[j])) j++;
      if (line[j] === '.' && /[0-9]/.test(line[j + 1] || '')) {
        j++;
        while (j < line.length && /[0-9]/.test(line[j])) j++;
      }
      if (line[j] === 'e' || line[j] === 'E') {
        let k = j + 1;
        if (line[k] === '+' || line[k] === '-') k++;
        if (/[0-9]/.test(line[k] || '')) {
          k++;
          while (k < line.length && /[0-9]/.test(line[k])) k++;
          j = k;
        }
      }
      toks.push({ type: 'num', value: Number(line.slice(i, j)), line: lineNo, text: line.slice(i, j) });
      i = j;
      continue;
    }

    // نصوص
    if (c === '"' || c === "'" || (lang === 'javascript' && c === '`')) {
      const quote = c;
      let j = i + 1;
      let value = '';
      while (j < line.length && line[j] !== quote) {
        if (line[j] === '\\' && j + 1 < line.length) {
          const nxt = line[j + 1];
          const map = { n: '\n', t: '\t', r: '\r', '\\': '\\', '"': '"', "'": "'", '`': '`' };
          value += (map[nxt] !== undefined ? map[nxt] : nxt);
          j += 2;
          continue;
        }
        value += line[j];
        j++;
      }
      const text = line.slice(i, j + 1);
      const isF = lang === 'javascript' ? quote === '`' : false;
      toks.push({
        type: isF ? 'fstr' : 'str',
        value: isF ? value : value,
        raw: value,
        line: lineNo,
        text
      });
      i = j + 1;
      continue;
    }

    // معرّفات وكلمات مفتاحية
    if (isIdentStart(c)) {
      let j = i;
      while (j < line.length && isIdentPart(line[j])) j++;
      const word = line.slice(i, j);

      // f-string في Python
      if (lang === 'python' && (word === 'f' || word === 'F') && (line[j] === '"' || line[j] === "'")) {
        const quote = line[j];
        let k = j + 1;
        let value = '';
        while (k < line.length && line[k] !== quote) {
          if (line[k] === '\\' && k + 1 < line.length) {
            const nxt = line[k + 1];
            const map = { n: '\n', t: '\t', '\\': '\\', '"': '"', "'": "'" };
            value += (map[nxt] !== undefined ? map[nxt] : nxt);
            k += 2;
            continue;
          }
          value += line[k];
          k++;
        }
        toks.push({ type: 'fstr', value, raw: value, line: lineNo, text: line.slice(i, k + 1) });
        i = k + 1;
        continue;
      }

      const keywords = lang === 'python' ? PY_KEYWORDS : JS_KEYWORDS;
      toks.push({ type: keywords.has(word) ? 'kw' : 'id', value: word, line: lineNo, text: word });
      i = j;
      continue;
    }

    // رموز
    let matched = null;
    for (const op of MULTI_OPS) {
      if (line.startsWith(op, i)) { matched = op; break; }
    }
    if (!matched && SINGLE_OPS.has(c)) matched = c;

    if (matched) {
      if ('([{'.includes(matched)) depth++;
      if (')]}'.includes(matched)) depth = Math.max(0, depth - 1);
      toks.push({ type: 'op', value: matched, line: lineNo, text: matched });
      i += matched.length;
      continue;
    }

    // رمز غير معروف
    toks.push({ type: 'op', value: c, line: lineNo, text: c });
    i++;
  }

  if (depth === 0) {
    toks.push({ type: 'newline', line: lineNo, text: '' });
  }
}

export { PY_KEYWORDS, JS_KEYWORDS };
