// js/core/interpreter.js
// مُفسِّر تعليمي مصغّر لـ Python و JavaScript — ينفّذ الكود خطوة بخطوة ويوثّق حالة الذاكرة
// ملاحظة: مُقيّم التعابير مُولّد (generator) حتى يت able المحركYield داخل الاستدعاءات والدوال,
// فيظهر الاستدعاء الذاتي (recursion) كسلسلة خطوات مرئية مع سجلّ نداءات حيّ.

import { parse, parseExprOnly } from './parser.js';

export const NULL = { __null: true };

class BreakSignal {}
class ContinueSignal {}
class ReturnSignal {
  constructor(value) { this.value = value; }
}

export class Heap {
  constructor() { this.objects = new Map(); this.nextId = 1; }
  alloc(kind, data) {
    const id = this.nextId++;
    const obj = { __kind: kind, id, data };
    this.objects.set(id, obj);
    return obj;
  }
}

export class Scope {
  constructor(parent, name, kind = 'block', lang = 'python') {
    this.parent = parent;
    this.name = name;
    this.kind = kind;
    this.lang = lang;
    this.vars = new Map();
    this.globalNames = new Set();
    this.nonlocalNames = new Set();
  }
  lookup(name) {
    let s = this;
    while (s) {
      if (s.vars.has(name)) return s.vars.get(name);
      s = s.parent;
    }
    return undefined;
  }
  has(name) {
    let s = this;
    while (s) {
      if (s.vars.has(name)) return true;
      s = s.parent;
    }
    return false;
  }
  assign(name, value) {
    if (this.lang === 'python' && this.kind === 'function') {
      if (this.globalNames.has(name)) {
        let g = this;
        while (g.parent) g = g.parent;
        g.vars.set(name, value);
        return true;
      }
      if (this.nonlocalNames.has(name)) {
        let s = this.parent;
        while (s && s.kind !== 'function') s = s.parent;
        if (s) { s.vars.set(name, value); return true; }
      }
      if (this.vars.has(name)) { this.vars.set(name, value); return true; }
      this.vars.set(name, value);
      return false;
    }
    let s = this;
    while (s) {
      if (s.vars.has(name)) { s.vars.set(name, value); return true; }
      s = s.parent;
    }
    this.vars.set(name, value);
    return false;
  }
  define(name, value) { this.vars.set(name, value); }
}

const isNull = (v) => v === NULL || v === null || v === undefined;
const isList = (v) => v && v.__kind === 'list';
const isDict = (v) => v && v.__kind === 'dict';
const isFunc = (v) => v && v.__kind === 'func';

function truthy(v, lang) {
  if (isNull(v)) return false;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0 && !Number.isNaN(v);
  if (typeof v === 'string') return v.length > 0;
  if (isList(v)) return v.data.length > 0;
  if (isDict(v)) return v.data.size > 0;
  return Boolean(v);
}

function deepEqual(a, b) {
  if (isNull(a) && isNull(b)) return true;
  if (typeof a !== typeof b) return false;
  if (isList(a) && isList(b)) {
    if (a.data.length !== b.data.length) return false;
    return a.data.every((x, i) => deepEqual(x, b.data[i]));
  }
  if (isDict(a) && isDict(b)) {
    if (a.data.size !== b.data.size) return false;
    for (const [k, v] of a.data) {
      if (!b.data.has(k) || !deepEqual(v, b.data.get(k))) return false;
    }
    return true;
  }
  return a === b;
}

function strictEqual(a, b) {
  const ta = typeof a, tb = typeof b;
  if (isNull(a) || isNull(b)) return isNull(a) && isNull(b);
  if (ta !== tb) return false;
  if (isList(a) || isDict(a)) return deepEqual(a, b);
  return a === b;
}

function pythonEqual(a, b) {
  const ta = typeof a, tb = typeof b;
  if (ta === 'boolean' && tb === 'number') return Number(a) === Number(b);
  if (tb === 'boolean' && ta === 'number') return Number(a) === Number(b);
  return deepEqual(a, b);
}

function looseEqual(a, b) {
  if (isNull(a) || isNull(b)) return isNull(a) && isNull(b);
  const ta = typeof a, tb = typeof b;
  if (ta === tb) return deepEqual(a, b);
  if ((ta === 'number' && tb === 'string') || (ta === 'string' && tb === 'number')) return Number(a) === Number(b);
  if (ta === 'boolean') return looseEqual(Number(a), b);
  if (tb === 'boolean') return looseEqual(a, Number(b));
  return false;
}

const MATH_FNS = {
  max: (...a) => Math.max(...a.flatMap((x) => (isList(x) ? x.data : [x]))),
  min: (...a) => Math.min(...a.flatMap((x) => (isList(x) ? x.data : [x]))),
  abs: (a) => Math.abs(a),
  floor: (a) => Math.floor(a),
  ceil: (a) => Math.ceil(a),
  round: (a) => Math.round(a),
  sqrt: (a) => Math.sqrt(a),
  pow: (a, b) => Math.pow(a, b),
  sign: (a) => Math.sign(a)
};

export function typeName(v, lang) {
  if (isNull(v)) return lang === 'python' ? 'NoneType' : 'null';
  if (typeof v === 'number') return lang === 'python' ? (Number.isInteger(v) ? 'int' : 'float') : 'number';
  if (typeof v === 'string') return 'str';
  if (typeof v === 'boolean') return 'bool';
  if (isList(v)) return 'list';
  if (isDict(v)) return 'dict';
  if (isFunc(v)) return 'function';
  return 'object';
}

export function formatOutput(v, lang) {
  if (isNull(v)) return lang === 'python' ? 'None' : 'null';
  if (typeof v === 'boolean') return lang === 'python' ? (v ? 'True' : 'False') : (v ? 'true' : 'false');
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return v;
  if (isList(v)) return '[' + v.data.map((x) => formatOutput(x, lang)).join(', ') + ']';
  if (isDict(v)) {
    const q = lang === 'python' ? "'" : '"';
    const body = [...v.data.entries()].map(([k, val]) => q + k + q + ': ' + formatOutput(val, lang)).join(', ');
    return '{' + body + '}';
  }
  if (isFunc(v)) return '<function ' + v.name + '>';
  return String(v);
}

export function describe(v, lang) {
  if (isNull(v)) return lang === 'python' ? 'None' : 'null';
  if (typeof v === 'boolean') return lang === 'python' ? (v ? 'True' : 'False') : (v ? 'true' : 'false');
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return '"' + v + '"';
  if (isList(v)) return '[' + v.data.map((x) => describe(x, lang)).join(', ') + ']';
  if (isDict(v)) {
    const body = [...v.data.entries()].map(([k, val]) => '"' + k + '": ' + describe(val, lang)).join(', ');
    return '{' + body + '}';
  }
  if (isFunc(v)) return 'ƒ ' + v.name + '(' + v.params.map((p) => (typeof p === 'string' ? p : p.name)).join(', ') + ')';
  return String(v);
}

function addr(id) { return '0x' + (0x7f00 + id * 16).toString(16); }

// ---------- الدوال المدمجة ----------

function pyBuiltins(ctx) {
  return {
    print: (args) => { ctx.output.push(args.map((a) => formatOutput(a, 'python')).join(' ')); return NULL; },
    len: (args) => {
      const v = args[0];
      if (typeof v === 'string') return v.length;
      if (isList(v)) return v.data.length;
      if (isDict(v)) return v.data.size;
      throw new Error('TypeError: object of type ' + typeName(v, 'python') + ' has no len()');
    },
    str: (args) => {
      const v = args[0];
      if (isNull(v)) return 'None';
      if (typeof v === 'string') return v;
      if (isList(v) || isDict(v)) return describe(v, 'python').slice(1, -1);
      return String(v);
    },
    int: (args) => Math.trunc(Number(args[0])),
    float: (args) => Number(args[0]),
    bool: (args) => truthy(args[0], 'python'),
    abs: (args) => Math.abs(args[0]),
    round: (args) => (args.length > 1 ? Number(args[0].toFixed(args[1])) : Math.round(args[0])),
    min: (args) => (args.length === 1 && isList(args[0]) ? Math.min(...args[0].data) : Math.min(...args)),
    max: (args) => (args.length === 1 && isList(args[0]) ? Math.max(...args[0].data) : Math.max(...args)),
    sum: (args) => (isList(args[0]) ? args[0].data.reduce((a, b) => a + b, 0) : 0),
    range: (args) => {
      let start = 0, stop = 0, step = 1;
      if (args.length === 1) stop = args[0];
      else { start = args[0]; stop = args[1]; if (args.length > 2) step = args[2]; }
      const out = [];
      if (step > 0) for (let i = start; i < stop; i += step) out.push(i);
      else for (let i = start; i > stop; i += step) out.push(i);
      return ctx.heap.alloc('list', out);
    },
    ord: (args) => args[0].charCodeAt(0),
    chr: (args) => String.fromCharCode(args[0]),
    isinstance: (args) => typeName(args[0], 'python') === typeName(args[1], 'python'),
    type: (args) => typeName(args[0], 'python')
  };
}

function jsBuiltins(ctx) {
  return {
    log: (args) => { ctx.output.push(args.map((a) => formatOutput(a, 'javascript')).join(' ')); return NULL; },
    error: (args) => { ctx.output.push(args.map((a) => formatOutput(a, 'javascript')).join(' ')); return NULL; },
    warn: (args) => { ctx.output.push(args.map((a) => formatOutput(a, 'javascript')).join(' ')); return NULL; }
  };
}

function jsGlobals(ctx) {
  return {
    Number: (args) => Number(args[0]),
    String: (args) => (isNull(args[0]) ? 'null' : (isList(args[0]) || isDict(args[0])) ? describe(args[0], 'javascript') : String(args[0])),
    Boolean: (args) => Boolean(args[0]),
    parseInt: (args) => parseInt(args[0], 10),
    parseFloat: (args) => parseFloat(args[0]),
    isNaN: (args) => Number.isNaN(Number(args[0])),
    alert: () => NULL
  };
}

// ---------- تنفيذ التعابير (مولّدات) ----------

function* evalExpr(node, scope, ctx) {
  switch (node.type) {
    case 'Num': return node.value;
    case 'Str': return node.value;
    case 'Bool': return node.value;
    case 'Null': return NULL;
    case 'Const': return node.value;
    case 'FStr': return yield* evalFString(node, scope, ctx);
    case 'Name': {
      const v = scope.lookup(node.id);
      if (v === undefined) {
        throw new Error(ctx.lang === 'python'
          ? `NameError: name '${node.id}' is not defined`
          : `ReferenceError: ${node.id} is not defined`);
      }
      return v;
    }
    case 'ListLit': {
      const out = [];
      for (const e of node.elems) out.push(yield* evalExpr(e, scope, ctx));
      return ctx.heap.alloc('list', out);
    }
    case 'DictLit': {
      const obj = ctx.heap.alloc('dict', new Map());
      for (const entry of node.entries) {
        const k = yield* evalExpr(entry.key, scope, ctx);
        const v = yield* evalExpr(entry.value, scope, ctx);
        obj.data.set(typeof k === 'string' ? k : describe(k, ctx.lang), v);
      }
      return obj;
    }
    case 'Unary': {
      const v = yield* evalExpr(node.arg, scope, ctx);
      if (node.op === '-') return -Number(v);
      if (node.op === '+') return Number(v);
      if (node.op === '!') return ctx.lang === 'python' ? !truthy(v, 'python') : !v;
      throw new Error('Unsupported unary operator ' + node.op);
    }
    case 'Logical': {
      const left = yield* evalExpr(node.left, scope, ctx);
      if (node.op === 'and' || node.op === '&&') {
        if (!truthy(left, ctx.lang)) return left;
        return yield* evalExpr(node.right, scope, ctx);
      }
      if (truthy(left, ctx.lang)) return left;
      return yield* evalExpr(node.right, scope, ctx);
    }
    case 'Binary': return yield* evalBinary(node, scope, ctx);
    case 'Index': {
      const obj = yield* evalExpr(node.object, scope, ctx);
      const idx = yield* evalExpr(node.index, scope, ctx);
      if (isList(obj)) {
        const i = Number(idx);
        if (i < 0 || i >= obj.data.length) throw new Error('IndexError: list index out of range');
        return obj.data[i];
      }
      if (isDict(obj)) {
        const k = String(idx);
        if (!obj.data.has(k)) throw new Error(`KeyError: '${k}'`);
        return obj.data.get(k);
      }
      if (typeof obj === 'string') return obj[Number(idx)];
      throw new Error('TypeError: object is not subscriptable');
    }
    case 'Slice': {
      const obj = yield* evalExpr(node.object, scope, ctx);
      const isStr = typeof obj === 'string';
      const data = isStr ? obj.split('') : (isList(obj) ? obj.data : null);
      if (!data) throw new Error('TypeError: object is not sliceable');
      const len = data.length;
      const norm = (v) => {
        if (v === null || v === undefined) return null;
        let i = Math.trunc(Number(v));
        if (i < 0) i += len;
        return i;
      };
      const step = node.step ? Math.trunc(Number(yield* evalExpr(node.step, scope, ctx))) : 1;
      if (step === 0) throw new Error('ValueError: slice step cannot be zero');
      let start = node.start !== null ? norm(yield* evalExpr(node.start, scope, ctx)) : null;
      let stop = node.stop !== null ? norm(yield* evalExpr(node.stop, scope, ctx)) : null;
      if (start === null) start = step > 0 ? 0 : len - 1;
      if (stop === null) stop = step > 0 ? len : -1;
      const out = [];
      if (step > 0) {
        const s = Math.max(0, start), e = Math.min(len, stop);
        for (let i = s; i < e; i += step) out.push(data[i]);
      } else {
        const s = Math.min(len - 1, start), e = Math.max(-1, stop);
        for (let i = s; i > e; i += step) out.push(data[i]);
      }
      return isStr ? out.join('') : ctx.heap.alloc('list', out);
    }
    case 'Member': return yield* evalMember(node, scope, ctx);
    case 'Call': return yield* evalCall(node, scope, ctx);
    case 'Update': {
      const cur = yield* evalExpr(node.target, scope, ctx);
      const next = node.op === '++' ? Number(cur) + 1 : Number(cur) - 1;
      yield* assignTo(node.target, next, scope, ctx);
      return node.prefix ? next : cur;
    }
    case 'AssignExpr': {
      let value = yield* evalExpr(node.value, scope, ctx);
      if (node.op !== '=') {
        const op = node.op.slice(0, -1);
        const cur = yield* evalExpr(node.target, scope, ctx);
        value = yield* evalBinary({ type: 'Binary', op, left: { type: 'Const', value: cur }, right: node.value, line: node.line }, scope, ctx);
      }
      yield* assignTo(node.target, value, scope, ctx);
      return value;
    }
    default:
      throw new Error('Unsupported expression: ' + node.type);
  }
}

function* evalFString(node, scope, ctx) {
  const raw = node.raw || '';
  let out = '';
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '{' && raw[i + 1] === '{') { out += '{'; i += 2; continue; }
    if (ch === '}' && raw[i + 1] === '}') { out += '}'; i += 2; continue; }
    if (ch === '{' || ch === '$') {
      if (ch === '$' && raw[i + 1] !== '{') { out += ch; i++; continue; }
      const start = ch === '$' ? i + 2 : i + 1;
      let depth = 1, j = start;
      while (j < raw.length && depth > 0) {
        if (raw[j] === '{') depth++;
        else if (raw[j] === '}') depth--;
        if (depth === 0) break;
        j++;
      }
      const inner = raw.slice(start, j);
      const sub = parseExprOnly(inner, ctx.lang);
      const v = yield* evalExpr(sub, scope, ctx);
      out += describe(v, ctx.lang);
      i = j + 1;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function* evalBinary(node, scope, ctx) {
  const op = node.op;
  const left = yield* evalExpr(node.left, scope, ctx);
  const right = yield* evalExpr(node.right, scope, ctx);

  if (op === '==') return ctx.lang === 'python' ? pythonEqual(left, right) : looseEqual(left, right);
  if (op === '!=') return ctx.lang === 'python' ? !pythonEqual(left, right) : !looseEqual(left, right);
  if (op === '===') return strictEqual(left, right);
  if (op === '!==') return !strictEqual(left, right);
  if (op === 'in') {
    if (typeof left === 'string' && typeof right === 'string') return right.includes(left);
    if (isList(right)) return right.data.some((x) => deepEqual(x, left));
    if (isDict(right)) return right.data.has(String(left));
    return false;
  }

  if (op === '+') {
    if (typeof left === 'string' || typeof right === 'string') {
      if (ctx.lang === 'javascript') {
        return (typeof left === 'string' ? left : String(left)) + (typeof right === 'string' ? right : String(right));
      }
      if (typeof left === 'string' && typeof right === 'string') return left + right;
      throw new Error('TypeError: can only concatenate str (not "' + typeName(right, 'python') + '") to str');
    }
    if (isList(left) && isList(right)) return ctx.heap.alloc('list', [...left.data, ...right.data]);
    if (typeof left === 'number' && typeof right === 'number') return left + right;
    throw new Error('TypeError: unsupported operand type(s) for +: ' + typeName(left, ctx.lang) + ' and ' + typeName(right, ctx.lang));
  }

  if (['-', '*', '/', '%', '//', '**'].includes(op)) {
    if (ctx.lang === 'python' && (typeof left === 'string' || typeof right === 'string')) {
      throw new Error('TypeError: unsupported operand type(s) for ' + op + ": '" + typeName(left, 'python') + "' and '" + typeName(right, 'python') + "'");
    }
    const a = Number(left), b = Number(right);
    if (op === '-') return a - b;
    if (op === '*') return a * b;
    if (op === '/') return b === 0 ? NaN : a / b;
    if (op === '%') return b === 0 ? NaN : a % b;
    if (op === '//') return Math.floor(a / b);
    if (op === '**') return Math.pow(a, b);
  }

  if (['<', '<=', '>', '>='].includes(op)) {
    if (typeof left === 'string' && typeof right === 'string') {
      return op === '<' ? left < right : op === '<=' ? left <= right : op === '>' ? left > right : left >= right;
    }
    const a = Number(left), b = Number(right);
    return op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : a >= b;
  }

  throw new Error('Unsupported operator ' + op);
}

function* evalMember(node, scope, ctx) {
  const obj = yield* evalExpr(node.object, scope, ctx);
  const name = node.name;

  if (node.object.type === 'Name' && node.object.id === 'console' && ctx.lang === 'javascript') {
    return jsBuiltins(ctx)[name] || NULL;
  }
  if (typeof obj === 'string') {
    if (name === 'length') return obj.length;
    return NULL;
  }
  if (isList(obj)) {
    if (name === 'length') return obj.data.length;
    return NULL;
  }
  if (isDict(obj)) {
    if (obj.data.has(name)) return obj.data.get(name);
    return NULL;
  }
  return NULL;
}

function* evalCall(node, scope, ctx) {
  const args = [];
  for (const a of node.args) args.push(yield* evalExpr(a, scope, ctx));

  if (node.callee.type === 'Member') {
    const method = node.callee.name;
    const objNode = node.callee.object;
    if (ctx.lang === 'javascript' && objNode.type === 'Name' && objNode.id === 'console') {
      const table = jsBuiltins(ctx);
      if (!table[method]) throw new Error(`TypeError: console.${method} is not a function`);
      return table[method](args);
    }
    if (ctx.lang === 'javascript' && objNode.type === 'Name' && objNode.id === 'Math') {
      if (!MATH_FNS[method]) throw new Error(`TypeError: Math.${method} is not a function`);
      return MATH_FNS[method](...args);
    }
    if (ctx.lang === 'javascript' && objNode.type === 'Name' && (objNode.id === 'Object' || objNode.id === 'Array')) {
      const ns = objNode.id === 'Object'
        ? { keys: (a) => ctx.heap.alloc('list', isDict(a[0]) ? [...a[0].data.keys()] : []), values: (a) => ctx.heap.alloc('list', isDict(a[0]) ? [...a[0].data.values()] : []) }
        : { isArray: (a) => isList(a[0]) };
      if (!ns[method]) throw new Error(`TypeError: ${objNode.id}.${method} is not a function`);
      return ns[method](args);
    }
    const obj = yield* evalExpr(objNode, scope, ctx);
    return callMethod(obj, method, args, ctx);
  }

  if (node.callee.type === 'Name') {
    const name = node.callee.id;
    const table = ctx.lang === 'python' ? pyBuiltins(ctx) : jsGlobals(ctx);
    if (table[name]) return table[name](args);
  }

  const callee = yield* evalExpr(node.callee, scope, ctx);
  if (isFunc(callee)) return yield* callFunction(callee, args, ctx);
  if (node.callee.type === 'Name') {
    const name = node.callee.id;
    throw new Error(ctx.lang === 'python' ? `NameError: name '${name}' is not defined` : `ReferenceError: ${name} is not defined`);
  }
  throw new Error('Value is not callable');
}

function callMethod(obj, method, args, ctx) {
  const lang = ctx.lang;

  if (typeof obj === 'string') {
    switch (method) {
      case 'toUpperCase': case 'upper': return obj.toUpperCase();
      case 'toLowerCase': case 'lower': return obj.toLowerCase();
      case 'trim': case 'strip': return obj.trim();
      case 'split': return ctx.heap.alloc('list', obj.split(args[0] === undefined ? ' ' : args[0]));
      case 'replace': return obj.replace(String(args[0]), String(args[1]));
      case 'replaceAll': return obj.split(String(args[0])).join(String(args[1]));
      case 'includes': case 'startswith': return obj.includes(String(args[0]));
      case 'endsWith': return obj.endsWith(String(args[0]));
      case 'indexOf': return obj.indexOf(String(args[0]));
      case 'charAt': return obj.charAt(Number(args[0]));
      case 'slice': return obj.slice(Number(args[0]), args[1] !== undefined ? Number(args[1]) : undefined);
      case 'repeat': return obj.repeat(Number(args[0]));
      case 'toString': return obj;
      default: throw new Error(`TypeError: no method '${method}' on string`);
    }
  }

  if (isList(obj)) {
    switch (method) {
      case 'append': case 'push': obj.data.push(args[0]); return NULL;
      case 'pop': return obj.data.length ? obj.data.pop() : NULL;
      case 'insert': obj.data.splice(Number(args[0]), 0, args[1]); return NULL;
      case 'remove': {
        const i = obj.data.findIndex((x) => deepEqual(x, args[0]));
        if (i >= 0) obj.data.splice(i, 1); else throw new Error('ValueError: list.remove(x): x not in list');
        return NULL;
      }
      case 'index': case 'indexOf': return obj.data.findIndex((x) => deepEqual(x, args[0]));
      case 'count': return obj.data.filter((x) => deepEqual(x, args[0])).length;
      case 'sort': {
        obj.data.sort((a, b) => {
          if (typeof a === 'number' && typeof b === 'number') return a - b;
          return String(describe(a, lang)).localeCompare(String(describe(b, lang)));
        });
        return NULL;
      }
      case 'reverse': obj.data.reverse(); return NULL;
      case 'clear': obj.data.length = 0; return NULL;
      case 'join': return obj.data.map((x) => (typeof x === 'string' ? x : describe(x, lang))).join(args[0] === undefined ? ',' : args[0]);
      case 'slice': {
        const a = Number(args[0]), b = args[1] === undefined ? obj.data.length : Number(args[1]);
        return ctx.heap.alloc('list', obj.data.slice(a, b));
      }
      case 'includes': return obj.data.some((x) => deepEqual(x, args[0]));
      case 'concat': {
        const other = isList(args[0]) ? args[0].data : [args[0]];
        return ctx.heap.alloc('list', [...obj.data, ...other]);
      }
      default: throw new Error(`AttributeError: 'list' object has no attribute '${method}'`);
    }
  }

  if (isDict(obj)) {
    switch (method) {
      case 'keys': return ctx.heap.alloc('list', [...obj.data.keys()]);
      case 'values': return ctx.heap.alloc('list', [...obj.data.values()]);
      case 'items': return ctx.heap.alloc('list', [...obj.data.entries()].map(([k, v]) => ctx.heap.alloc('list', [k, v])));
      case 'get': return obj.data.has(String(args[0])) ? obj.data.get(String(args[0])) : (args[1] !== undefined ? args[1] : NULL);
      case 'pop': {
        const k = String(args[0]);
        if (!obj.data.has(k)) return NULL;
        const v = obj.data.get(k);
        obj.data.delete(k);
        return v;
      }
      default: throw new Error(`AttributeError: 'dict' object has no attribute '${method}'`);
    }
  }

  if (isFunc(obj)) throw new Error('TypeError: object is not callable');
  throw new Error('TypeError: object is not subscriptable');
}

function* callFunction(fn, args, ctx) {
  const scope = new Scope(fn.closure, 'function:' + fn.name, 'function', ctx.lang);
  for (let i = 0; i < fn.params.length; i++) {
    const p = fn.params[i];
    const name = typeof p === 'string' ? p : p.name;
    if (args[i] !== undefined) scope.define(name, args[i]);
    else if (typeof p === 'object' && p.default) {
      const dv = yield* evalExpr(p.default, scope, ctx);
      scope.define(name, dv);
    } else scope.define(name, NULL);
  }

  const frame = { name: fn.name, params: fn.params.map((p, i) => ({ name: typeof p === 'string' ? p : p.name, value: args[i] })), line: fn.body?.line || 0 };
  ctx.callStack.push(frame);
  try {
    yield* execBlock(fn.body.body, scope, ctx);
  } catch (e) {
    ctx.callStack.pop();
    if (e instanceof ReturnSignal) return e.value;
    throw e;
  }
  ctx.callStack.pop();
  return NULL;
}

function* assignTo(target, value, scope, ctx) {
  if (target.type === 'Name') {
    scope.assign(target.id, value);
    return;
  }
  if (target.type === 'Index') {
    const obj = yield* evalExpr(target.object, scope, ctx);
    const idx = yield* evalExpr(target.index, scope, ctx);
    if (isList(obj)) {
      let i = Number(idx);
      if (i < 0) i += obj.data.length;
      if (i < 0 || i >= obj.data.length) throw new Error('IndexError: list assignment index out of range');
      obj.data[i] = value;
      return;
    }
    if (isDict(obj)) { obj.data.set(String(idx), value); return; }
    throw new Error('TypeError: object does not support item assignment');
  }
  if (target.type === 'Member') {
    const obj = yield* evalExpr(target.object, scope, ctx);
    if (isDict(obj)) { obj.data.set(target.name, value); return; }
    throw new Error('TypeError: object does not support attribute assignment');
  }
  throw new Error('Invalid assignment target');
}

// ---------- تنفيذ البيانات (generator) ----------

function* execBlock(stmts, scope, ctx) {
  for (const st of stmts) {
    yield* execStmt(st, scope, ctx);
  }
}

function* execStmt(st, scope, ctx) {
  switch (st.type) {
    case 'VarDecl': {
      for (let i = 0; i < st.names.length; i++) {
        const v = st.inits[i] ? yield* evalExpr(st.inits[i], scope, ctx) : NULL;
        scope.define(st.names[i], v);
      }
      yield makeStep(st.line, scope, ctx);
      break;
    }
    case 'Assign': {
      const value = yield* evalExpr(st.value, scope, ctx);
      if (st.op === '=') {
        yield* assignTo(st.target, value, scope, ctx);
      } else {
        const op = st.op.slice(0, -1);
        const cur = yield* evalExpr(st.target, scope, ctx);
        const merged = { type: 'Binary', op, left: { type: 'Const', value: cur }, right: st.value, line: st.line };
        yield* assignTo(st.target, yield* evalBinary(merged, scope, ctx), scope, ctx);
      }
      yield makeStep(st.line, scope, ctx);
      break;
    }
    case 'ExprStmt': {
      yield* evalExpr(st.expr, scope, ctx);
      yield makeStep(st.line, scope, ctx);
      break;
    }
    case 'If': {
      let done = false;
      for (const br of st.branches) {
        if (truthy(yield* evalExpr(br.cond, scope, ctx), ctx.lang)) {
          yield* execBlock(br.body.body, scope, ctx);
          done = true;
          break;
        }
      }
      if (!done && st.elseBody) yield* execBlock(st.elseBody.body, scope, ctx);
      yield makeStep(st.line, scope, ctx);
      break;
    }
    case 'While': {
      let guard = 0;
      while (truthy(yield* evalExpr(st.cond, scope, ctx), ctx.lang)) {
        if (++guard > 50000) throw new Error('Error: تجاوز الحد الأقصى لعدد التكرارات (حلقة لا نهائية)');
        yield makeStep(st.line, scope, ctx);
        try {
          yield* execBlock(st.body.body, scope, ctx);
        } catch (e) {
          if (e instanceof BreakSignal) break;
          if (e instanceof ContinueSignal) continue;
          throw e;
        }
      }
      yield makeStep(st.line, scope, ctx);
      break;
    }
    case 'For': {
      if (st.kind === 'cstyle') {
        const loopScope = new Scope(scope, 'loop', 'loop', ctx.lang);
        if (st.init) {
          const v = yield* evalExpr(st.init.value, loopScope, ctx);
          loopScope.define(st.init.target.id, v);
        }
        let guard = 0;
        while (truthy(yield* evalExpr(st.cond, loopScope, ctx), ctx.lang)) {
          if (++guard > 50000) throw new Error('Error: تجاوز الحد الأقصى لعدد التكرارات (حلقة لا نهائية)');
          yield makeStep(st.line, loopScope, ctx);
          try {
            yield* execBlock(st.body.body, loopScope, ctx);
          } catch (e) {
            if (e instanceof BreakSignal) break;
            if (e instanceof ContinueSignal) { /* المتابعة */ }
            else throw e;
          }
          if (st.update) {
            if (st.update.type === 'Update') {
              const cur = loopScope.lookup(st.update.target.id);
              const next = st.update.op === '++' ? Number(cur) + 1 : Number(cur) - 1;
              loopScope.define(st.update.target.id, next);
            } else {
              const cur = loopScope.lookup(st.update.target.id);
              const merged = { type: 'Binary', op: st.update.op[0], left: { type: 'Const', value: cur }, right: st.update.value, line: st.update.line };
              loopScope.define(st.update.target.id, yield* evalBinary(merged, loopScope, ctx));
            }
          }
        }
        yield makeStep(st.line, loopScope, ctx);
        break;
      }

      const it = yield* evalExpr(st.iterable, scope, ctx);
      const items = iterableToList(it, ctx);
      const loopScope = new Scope(scope, 'loop', 'loop', ctx.lang);
      for (const item of items) {
        loopScope.define(st.varName, item);
        yield makeStep(st.line, loopScope, ctx);
        try {
          yield* execBlock(st.body.body, loopScope, ctx);
        } catch (e) {
          if (e instanceof BreakSignal) break;
          if (e instanceof ContinueSignal) continue;
          throw e;
        }
      }
      yield makeStep(st.line, loopScope, ctx);
      break;
    }
    case 'FuncDef': {
      scope.define(st.name, { __kind: 'func', name: st.name, params: st.params, body: st.body, closure: scope });
      yield makeStep(st.line, scope, ctx);
      break;
    }
    case 'Return': {
      const v = st.expr ? yield* evalExpr(st.expr, scope, ctx) : NULL;
      throw new ReturnSignal(v);
    }
    case 'Break': throw new BreakSignal();
    case 'Continue': throw new ContinueSignal();
    case 'ScopeDecl': {
      st.names.forEach((n) => {
        if (st.kind === 'global') scope.globalNames.add(n);
        else scope.nonlocalNames.add(n);
      });
      yield makeStep(st.line, scope, ctx);
      break;
    }
    case 'Pass': yield makeStep(st.line, scope, ctx); break;
    default:
      throw new Error('Unsupported statement: ' + st.type);
  }
}

function iterableToList(it, ctx) {
  if (isList(it)) return it.data;
  if (isDict(it)) return [...it.data.keys()];
  if (typeof it === 'string') return it.split('');
  if (typeof it === 'number') {
    const out = [];
    for (let i = 0; i < it; i++) out.push(i);
    return out;
  }
  throw new Error('TypeError: object is not iterable');
}

function makeStep(line, scope, ctx) {
  return { type: 'step', line, snapshot: capture(scope, ctx) };
}

function capture(scope, ctx) {
  const chain = [];
  let s = scope;
  while (s) { chain.unshift(s); s = s.parent; }

  const scopes = chain.map((sc) => ({
    name: sc.name,
    kind: sc.kind,
    vars: [...sc.vars.entries()].map(([name, value]) => ({
      name,
      type: typeName(value, ctx.lang),
      value: describe(value, ctx.lang),
      ref: (isList(value) || isDict(value)) ? addr(value.id) : null
    }))
  }));

  const heap = [...ctx.heap.objects.values()].map((o) => ({
    id: addr(o.id),
    kind: o.kind,
    content: describe(o, ctx.lang)
  }));

  const stack = (ctx.callStack || []).map((f) => ({
    name: f.name,
    params: f.params.map((p) => ({ name: p.name, value: describe(p.value, ctx.lang) }))
  }));

  return { scopes, heap, stack, output: ctx.output.slice() };
}

// ---------- الواجهة العامة ----------

export function createTracer(code, lang) {
  const ast = parse(code, lang);
  const heap = new Heap();
  const output = [];
  const ctx = { heap, output, lang, callStack: [] };
  const globals = new Scope(null, 'global', 'global', lang);
  let gen = execBlock(ast.body, globals, ctx);

  return {
    lang,
    ast,
    reset() {
      ctx.heap.objects.clear();
      ctx.heap.nextId = 1;
      ctx.output.length = 0;
      ctx.callStack.length = 0;
      globals.vars.clear();
      gen = execBlock(ast.body, globals, ctx);
    },
    next() {
      try {
        const r = gen.next();
        if (r.done) return { done: true, output: ctx.output.slice() };
        return { done: false, line: r.value.line, snapshot: r.value.snapshot };
      } catch (err) {
        return { done: true, error: err.message, stack: err.stack, output: ctx.output.slice() };
      }
    }
  };
}

export function runToEnd(code, lang, maxSteps = 200000) {
  const tracer = createTracer(code, lang);
  let steps = 0;
  while (steps < maxSteps) {
    const r = tracer.next();
    steps++;
    if (r.done) {
      if (r.error) return { ok: false, error: r.error, output: r.output || [], steps };
      return { ok: true, output: r.output || [], steps };
    }
  }
  return { ok: false, error: 'تجاوز الحد الأقصى لعدد الخطوات', output: [], steps };
}
