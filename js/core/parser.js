// js/core/parser.js
// مُحلِّل نحوي مشترك يبني شجرة تجريدية (AST) لـ Python و JavaScript

import { tokenize } from './lexer.js';

const ASSIGN_OPS = new Set(['=', '+=', '-=', '*=', '/=', '%=', '//=', '**=']);
const COMPARISON_OPS = new Set(['==', '!=', '<', '<=', '>', '>=', '===', '!==', 'in']);

class Parser {
  constructor(tokens, lang) {
    this.toks = tokens;
    this.lang = lang;
    this.pos = 0;
  }

  peek(k = 0) { return this.toks[Math.min(this.pos + k, this.toks.length - 1)]; }
  next() { return this.toks[this.pos++]; }
  at(type, value) {
    const t = this.peek();
    return t.type === type && (value === undefined || t.value === value);
  }
  atOp(...vals) {
    const t = this.peek();
    return t.type === 'op' && vals.includes(t.value);
  }
  atKw(...vals) {
    const t = this.peek();
    return t.type === 'kw' && vals.includes(t.value);
  }
  eat(type, value) {
    if (this.at(type, value)) return this.next();
    return null;
  }
  expect(type, value) {
    if (this.at(type, value)) return this.next();
    const t = this.peek();
    throw new Error(`توقع رمز ${value ?? type} في السطر ${t.line}، ووجد: '${t.text}'`);
  }
  skipNewlines() {
    while (this.at('newline')) this.next();
  }

  parseProgram() {
    const body = [];
    this.skipNewlines();
    while (!this.at('eof')) {
      body.push(...this.parseStatement());
      this.skipNewlines();
    }
    return { type: 'Program', body };
  }

  parseBlock() {
    if (this.lang === 'python') {
      this.skipNewlines();
      this.expect('op', ':');
      this.skipNewlines();
      this.expect('indent');
      const body = [];
      this.skipNewlines();
      while (!this.at('dedent') && !this.at('eof')) {
        body.push(...this.parseStatement());
        this.skipNewlines();
      }
      this.eat('dedent');
      return { type: 'Block', body };
    }
    this.expect('op', '{');
    const body = [];
    while (!this.atOp('}')) {
      if (this.at('eof')) break;
      body.push(...this.parseStatement());
      this.skipNewlines();
    }
    this.expect('op', '}');
    return { type: 'Block', body };
  }

  parseStatement() {
    const t = this.peek();
    const line = t.line;

    if (t.type === 'kw') {
      switch (t.value) {
        case 'if': return [this.parseIf()];
        case 'while': return [this.parseWhile()];
        case 'for': return [this.parseFor()];
        case 'def': return [this.parseFunction()];
        case 'function': return [this.parseFunction()];
        case 'return': {
          this.next();
          let expr = null;
          if (!this.at('newline') && !this.at('op', '}') && !this.at('eof') && !this.at('dedent')) {
            expr = this.parseExpression();
          }
          this.endStatement();
          return [{ type: 'Return', expr, line }];
        }
        case 'break': { this.next(); this.endStatement(); return [{ type: 'Break', line }]; }
        case 'continue': { this.next(); this.endStatement(); return [{ type: 'Continue', line }]; }
        case 'const': case 'let': case 'var': return [this.parseVarDecl()];
        case 'pass': { this.next(); this.endStatement(); return [{ type: 'Pass', line }]; }
        case 'global': case 'nonlocal': {
          const kind = this.next().value;
          const names = [];
          while (true) {
            names.push(this.expect('id').value);
            if (this.atOp(',')) { this.next(); continue; }
            break;
          }
          this.endStatement();
          return [{ type: 'ScopeDecl', kind, names, line }];
        }
        case 'import': case 'from': {
          // تخطي الاستيراد كسطر مستقل
          while (!this.at('newline') && !this.at('eof')) this.next();
          this.endStatement();
          return [];
        }
        default: break;
      }
    }

    if (this.lang === 'javascript' && t.type === 'id' && t.value === 'function') {
      return [this.parseFunction()];
    }

    // بيان تعبير أو إسناد
    const expr = this.parseExpression();
    if (this.at('op') && ASSIGN_OPS.has(this.peek().value)) {
      const op = this.next().value;
      const value = this.parseExpression();
      this.endStatement();
      return [{ type: 'Assign', op, target: expr, value, line }];
    }
    this.endStatement();
    return [{ type: 'ExprStmt', expr, line }];
  }

  endStatement() {
    if (this.lang === 'python') {
      if (this.at('newline')) this.next();
      else if (this.at('dedent') || this.at('eof')) { /* نهاية ضمنية */ }
    } else {
      if (this.atOp(';')) this.next();
    }
  }

  parseVarDecl() {
    const line = this.peek().line;
    const kind = this.next().value; // const/let/var
    const names = [];
    const inits = [];
    do {
      const nameTok = this.expect('id');
      names.push(nameTok.value);
      let init = null;
      if (this.atOp('=')) { this.next(); init = this.parseExpression(); }
      inits.push(init);
    } while (this.atOp(',') && this.next());
    this.endStatement();
    return { type: 'VarDecl', kind, names, inits, line };
  }

  parseIf() {
    const line = this.peek().line;
    this.next(); // if
    const cond = this.parseExpression();
    const body = this.parseBlock();
    const branches = [{ cond, body }];
    let elseBody = null;

    if (this.lang === 'python') {
      while (this.atKw('elif')) {
        this.next();
        const c2 = this.parseExpression();
        const b2 = this.parseBlock();
        branches.push({ cond: c2, body: b2 });
      }
      if (this.atKw('else')) {
        this.next();
        elseBody = this.parseBlock();
      }
    } else {
      while (this.atKw('else') && this.peek(1).type === 'kw' && this.peek(1).value === 'if') {
        this.next(); this.next();
        const c2 = this.parseExpression();
        const b2 = this.parseBlock();
        branches.push({ cond: c2, body: b2 });
      }
      if (this.atKw('else')) {
        this.next();
        elseBody = this.parseBlock();
      }
    }
    return { type: 'If', branches, elseBody, line };
  }

  parseWhile() {
    const line = this.peek().line;
    this.next();
    const cond = this.parseExpression();
    const body = this.parseBlock();
    return { type: 'While', cond, body, line };
  }

  parseFor() {
    const line = this.peek().line;
    this.next(); // for

    if (this.lang === 'python') {
      const varTok = this.expect('id');
      const varName = varTok.value;
      this.expect('kw', 'in');
      const iterable = this.parseExpression();
      const body = this.parseBlock();
      return { type: 'For', kind: 'iter', varName, iterable, body, line };
    }

    // JavaScript
    let initTarget = null;
    let init = null, cond = null, update = null, iterable = null, kind = 'cstyle';
    if (this.atOp('(')) {
      this.next();
      if (!this.atOp(';')) {
        const kw = this.peek();
        if (kw.type === 'kw' && ['let', 'const', 'var'].includes(kw.value)) this.next();
        const nameT = this.expect('id');
        if (this.atKw('of')) {
          this.next();
          iterable = this.parseExpression();
          kind = 'of';
          initTarget = nameT.value;
        } else if (this.atOp('=')) {
          this.next();
          init = { type: 'Assign', op: '=', target: { type: 'Name', id: nameT.value }, value: this.parseExpression(), line: nameT.line };
          initTarget = nameT.value;
        } else if (this.atOp(',')) {
          while (this.atOp(',')) {
            this.next();
            this.expect('id');
            if (this.atOp('=')) { this.next(); this.parseExpression(); }
          }
        }
      }
      if (kind === 'cstyle') {
        this.expect('op', ';');
        if (!this.atOp(';')) cond = this.parseExpression();
        this.expect('op', ';');
        if (!this.atOp(')')) {
          const target = { type: 'Name', id: this.expect('id').value };
          if (this.atOp('++') || this.atOp('--')) {
            const u = this.next();
            update = { type: 'Update', target, op: u.value, prefix: false };
          } else {
            const op = this.next().value;
            const value = this.parseExpression();
            update = { type: 'Assign', op, target, value };
          }
        }
        while (!this.atOp(')')) this.next();
        this.expect('op', ')');
      } else {
        this.expect('op', ')');
      }
    }
    const body = this.parseBlock();
    return { type: 'For', kind, varName: kind === 'of' ? initTarget : initTarget, init, cond, update, iterable, body, line };
  }

  parseFunction() {
    const line = this.peek().line;
    this.next(); // def / function
    const name = this.expect('id').value;
    this.expect('op', '(');
    const params = [];
    while (!this.atOp(')')) {
      const p = this.expect('id').value;
      let def = null;
      if (this.atOp('=')) { this.next(); def = this.parseExpression(); }
      params.push({ name: p, default: def });
      if (this.atOp(',')) this.next();
    }
    this.expect('op', ')');
    const body = this.parseBlock();
    return { type: 'FuncDef', name, params, body, line };
  }

  // ---------- التعابير ----------

  parseExpression() { return this.parseAssignment(); }

  parseAssignment() {
    const left = this.parseLogicalOr();
    const t = this.peek();
    if (t.type === 'op' && ASSIGN_OPS.has(t.value)) {
      const op = this.next().value;
      const value = this.parseAssignment();
      return { type: 'AssignExpr', op, target: left, value, line: t.line };
    }
    return left;
  }

  parseLogicalOr() {
    let left = this.parseLogicalAnd();
    while (this.atOp('||') || this.atKw('or')) {
      const t = this.next();
      const right = this.parseLogicalAnd();
      left = { type: 'Logical', op: this.lang === 'python' ? 'or' : '||', left, right, line: t.line };
    }
    return left;
  }

  parseLogicalAnd() {
    let left = this.parseNot();
    while (this.atOp('&&') || this.atKw('and')) {
      const t = this.next();
      const right = this.parseNot();
      left = { type: 'Logical', op: this.lang === 'python' ? 'and' : '&&', left, right, line: t.line };
    }
    return left;
  }

  parseNot() {
    if (this.atOp('!') || this.atKw('not')) {
      const t = this.next();
      const arg = this.parseNot();
      return { type: 'Unary', op: '!', arg, line: t.line };
    }
    return this.parseComparison();
  }

  parseComparison() {
    let left = this.parseAdditive();
    while (true) {
      const t = this.peek();
      if (t.type === 'op' && COMPARISON_OPS.has(t.value)) {
        this.next();
        const right = this.parseAdditive();
        left = { type: 'Binary', op: t.value, left, right, line: t.line };
      } else if (this.atKw('in')) {
        this.next();
        const right = this.parseAdditive();
        left = { type: 'Binary', op: 'in', left, right, line: t.line };
      } else break;
    }
    return left;
  }

  parseAdditive() {
    let left = this.parseMultiplicative();
    while (this.atOp('+') || this.atOp('-')) {
      const t = this.next();
      const right = this.parseMultiplicative();
      left = { type: 'Binary', op: t.value, left, right, line: t.line };
    }
    return left;
  }

  parseMultiplicative() {
    let left = this.parseUnary();
    while (this.atOp('*') || this.atOp('/') || this.atOp('%') || this.atOp('//')) {
      const t = this.next();
      const right = this.parseUnary();
      left = { type: 'Binary', op: t.value, left, right, line: t.line };
    }
    return left;
  }

  parseUnary() {
    if (this.atOp('++') || this.atOp('--')) {
      const t = this.next();
      const arg = this.parseUnary();
      return { type: 'Update', target: arg, op: t.value, prefix: true, line: t.line };
    }
    if (this.atOp('-') || this.atOp('+') || this.atOp('!')) {
      const t = this.next();
      const arg = this.parseUnary();
      return { type: 'Unary', op: t.value, arg, line: t.line };
    }
    return this.parsePostfix();
  }

  parsePostfix() {
    let expr = this.parsePrimary();
    while (true) {
      if (this.atOp('(')) {
        const t = this.next();
        const args = [];
        while (!this.atOp(')')) {
          args.push(this.parseExpression());
          if (this.atOp(',')) this.next();
        }
        this.expect('op', ')');
        expr = { type: 'Call', callee: expr, args, line: t.line };
      } else if (this.atOp('[')) {
        const t = this.next();
        if (this.lang === 'python') {
          let start = null;
          let isSlice = false;
          if (this.atOp(':')) { isSlice = true; }
          else {
            const idx = this.parseExpression();
            if (this.atOp(':')) { isSlice = true; start = idx; }
            else { this.expect('op', ']'); expr = { type: 'Index', object: expr, index: idx, line: t.line }; }
          }
          if (isSlice) {
            this.expect('op', ':');
            let stop = null;
            let step = null;
            if (!this.atOp(']') && !this.atOp(':')) stop = this.parseExpression();
            if (this.atOp(':')) { this.next(); if (!this.atOp(']')) step = this.parseExpression(); }
            this.expect('op', ']');
            expr = { type: 'Slice', object: expr, start, stop, step, line: t.line };
          }
        } else {
          const index = this.parseExpression();
          this.expect('op', ']');
          expr = { type: 'Index', object: expr, index, line: t.line };
        }
      } else if (this.atOp('++') || this.atOp('--')) {
        const t = this.next();
        expr = { type: 'Update', target: expr, op: t.value, prefix: false, line: t.line };
      } else if (this.atOp('.')) {
        const t = this.next();
        const nameTok = this.peek();
        let name;
        if (nameTok.type === 'id' || nameTok.type === 'kw') { this.next(); name = nameTok.value; }
        else name = this.next().value;
        expr = { type: 'Member', object: expr, name, line: t.line };
      } else break;
    }
    return expr;
  }

  parsePrimary() {
    const t = this.peek();

    if (t.type === 'num') { this.next(); return { type: 'Num', value: t.value, line: t.line }; }
    if (t.type === 'str') { this.next(); return { type: 'Str', value: t.value, line: t.line }; }
    if (t.type === 'fstr') { this.next(); return { type: 'FStr', raw: t.value, line: t.line }; }
    if (t.type === 'id') { this.next(); return { type: 'Name', id: t.value, line: t.line }; }

    if (t.type === 'kw') {
      if (t.value === 'True' || t.value === 'true') { this.next(); return { type: 'Bool', value: true, line: t.line }; }
      if (t.value === 'False' || t.value === 'false') { this.next(); return { type: 'Bool', value: false, line: t.line }; }
      if (t.value === 'None' || t.value === 'null' || t.value === 'undefined') { this.next(); return { type: 'Null', line: t.line }; }
    }

    if (this.atOp('(')) {
      this.next();
      const e = this.parseExpression();
      this.expect('op', ')');
      return e;
    }

    if (this.atOp('[')) {
      const line = t.line;
      this.next();
      const elems = [];
      while (!this.atOp(']')) {
        if (this.atKw('for')) break; // قوائم الفهم غير مدعومة هنا
        elems.push(this.parseExpression());
        if (this.atOp(',')) this.next();
      }
      this.expect('op', ']');
      return { type: 'ListLit', elems, line };
    }

    if (this.atOp('{')) {
      const line = t.line;
      this.next();
      const entries = [];
      while (!this.atOp('}')) {
        let key = this.parseExpression();
        if (key.type === 'Name') key = { type: 'Str', value: key.id, line: key.line };
        this.expect('op', ':');
        const value = this.parseExpression();
        entries.push({ key, value });
        if (this.atOp(',')) this.next();
      }
      this.expect('op', '}');
      return { type: 'DictLit', entries, line };
    }

    throw new Error(`تعبير غير متوقع '${t.text}' في السطر ${t.line}`);
  }
}

export function parseExprOnly(src, lang = 'python') {
  const tokens = tokenize(src, lang);
  const p = new Parser(tokens, lang);
  return p.parseExpression();
}

export function parse(src, lang = 'python') {
  const tokens = tokenize(src, lang);
  const p = new Parser(tokens, lang);
  return p.parseProgram();
}
