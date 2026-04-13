import type {
  ProgramNode, FuncDeclNode, StructDeclNode, BlockNode, StmtNode, ExprNode,
  VarDeclNode, ShortDeclNode, AssignmentNode, CompoundAssignNode,
  IfStmtNode, ForStmtNode, SwitchStmtNode, ReturnStmtNode,
  BinaryExprNode, UnaryExprNode, LiteralNode, IdentifierNode,
  FuncCallNode, BuiltinCallNode, SliceExprNode, MatrixExprNode,
  StructInstNode, IndexAccessNode, MatrixAccessNode, AttributeAccessNode,
  GoType,
} from '../ast/nodes';
import { Environment, type GoValue } from './environment';
import {
  applyAdd, applySub, applyMul, applyDiv, applyMod,
  toNumeric, areEqualityCompatible, areRelationalCompatible,
} from './typeCoercion';
import { generateDot } from './astDot';

/* ── Types returned by the API ── */
export interface ErrorEntry {
  number: number;
  description: string;
  line: number;
  column: number;
  type: 'Léxico' | 'Sintáctico' | 'Semántico';
}

export interface SymbolEntry {
  id: string;
  symbolType: 'Variable' | 'Función' | 'Struct';
  dataType: string;
  scope: string;
  line: number;
  column: number;
}

export interface ExecuteResult {
  output: string;
  errors: ErrorEntry[];
  symbolTable: SymbolEntry[];
  ast: string; // Graphviz DOT
}

/* ── Control-flow signals ── */
class ReturnSignal { constructor(public value: GoValue | null) {} }
class BreakSignal {}
class ContinueSignal {}

/* ── Default value per type ── */
function defaultValue(t: GoType): GoValue {
  if (t === 'int' || t === 'rune') return { value: 0, dataType: t };
  if (t === 'float64') return { value: 0.0, dataType: 'float64' };
  if (t === 'string')  return { value: '', dataType: 'string' };
  if (t === 'bool')    return { value: false, dataType: 'bool' };
  return { value: null, dataType: t }; // structs / slices / nil
}

/* ── fmt.Println formatter ── */
function formatValue(val: GoValue): string {
  const { value, dataType } = val;
  if (value === null) return 'nil';
  if (dataType === 'bool') return String(value);
  if (dataType === 'rune') return String.fromCharCode(value as number);
  if (dataType.startsWith('[]')) {
    const arr = value as GoValue[];
    return '[' + arr.map(formatValue).join(' ') + ']';
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, GoValue>;
    const fields = Object.entries(obj)
      .map(([k, v]) => `${k}: ${formatValue(v)}`)
      .join(', ');
    return `${dataType}{${fields}}`;
  }
  return String(value);
}

/* ════════════════════════════════════════════
   INTERPRETER CLASS
   ════════════════════════════════════════════ */
export class Interpreter {
  private output = '';
  private errors: ErrorEntry[];
  private symbols: SymbolEntry[] = [];
  private insideLoop = 0;   // depth counter for loop nesting
  private insideSwitch = 0; // depth counter for switch nesting
  private currentFuncReturnType: GoType | null = null;

  constructor(prefixErrors: ErrorEntry[] = []) {
    this.errors = prefixErrors.map((e, i) => ({ ...e, number: i + 1 }));
  }
  private structs = new Map<string, StructDeclNode>();
  private functions = new Map<string, FuncDeclNode>();
  private globalEnv = new Environment(null, 'Global');
  private currentScope = 'Global';

  /* ── Error helpers ── */
  private semError(msg: string, line: number, col: number) {
    this.errors.push({
      number: this.errors.length + 1,
      description: msg,
      line, column: col,
      type: 'Semántico',
    });
  }

  /* ── Symbol table helpers ── */
  private recordSymbol(
    id: string, symbolType: 'Variable' | 'Función' | 'Struct',
    dataType: string, scope: string, line: number, col: number
  ) {
    this.symbols.push({ id, symbolType, dataType, scope, line, column: col });
  }

  /* ════════════════════════════════════════════
     MAIN ENTRY
     ════════════════════════════════════════════ */
  run(ast: ProgramNode): ExecuteResult {
    /* Pass 1 — register all structs and functions */
    for (const node of ast.body) {
      if (node.type === 'StructDecl') {
        if (this.structs.has(node.name) || this.functions.has(node.name)) {
          this.semError(`Nombre duplicado: '${node.name}'`, node.line, node.col);
        } else {
          this.structs.set(node.name, node);
          this.recordSymbol(node.name, 'Struct', node.name, 'Global', node.line, node.col);
        }
      } else if (node.type === 'FuncDecl') {
        if (this.functions.has(node.name) || this.structs.has(node.name)) {
          this.semError(`Nombre duplicado: '${node.name}'`, node.line, node.col);
        } else {
          this.functions.set(node.name, node);
          this.recordSymbol(node.name, 'Función', node.returnType ?? 'void', 'Global', node.line, node.col);
        }
      }
    }

    /* Pass 2 — execute main */
    const main = this.functions.get('main');
    if (!main) {
      this.semError('No se encontró la función main()', 0, 0);
    } else {
      try {
        this.executeFunc(main, [], this.globalEnv);
      } catch (e) {
        if (e instanceof Error) {
          this.errors.push({
            number: this.errors.length + 1,
            description: e.message,
            line: 0, column: 0,
            type: 'Semántico',
          });
        }
      }
    }

    return {
      output: this.output,
      errors: this.errors,
      symbolTable: this.symbols,
      ast: generateDot(ast),
    };
  }

  /* ════════════════════════════════════════════
     FUNCTION EXECUTION
     ════════════════════════════════════════════ */
  private executeFunc(
    fn: FuncDeclNode,
    args: GoValue[],
    callerEnv: Environment
  ): GoValue | null {
    const prevScope = this.currentScope;
    const prevReturnType = this.currentFuncReturnType;
    this.currentScope = fn.name;
    this.currentFuncReturnType = fn.returnType;
    const env = this.globalEnv.child(fn.name);

    /* Bind parameters */
    for (let i = 0; i < fn.params.length; i++) {
      const param = fn.params[i];
      const arg = args[i] ?? defaultValue(param.dataType);
      /* structs/slices passed by reference — share the object; primitives copied */
      const isRef = param.dataType.startsWith('[]') || this.structs.has(param.dataType);
      env.define(param.name, isRef ? arg : { ...arg });
      this.recordSymbol(param.name, 'Variable', param.dataType, fn.name, param.line, param.col);
    }

    const result = this.execBlock(fn.body, env);
    this.currentScope = prevScope;
    this.currentFuncReturnType = prevReturnType;

    if (result instanceof ReturnSignal) return result.value;
    return null;
  }

  /* ════════════════════════════════════════════
     BLOCK
     ════════════════════════════════════════════ */
  private execBlock(
    block: BlockNode,
    parentEnv: Environment
  ): ReturnSignal | BreakSignal | ContinueSignal | null {
    const env = parentEnv.child(this.currentScope);
    for (const stmt of block.body) {
      const signal = this.execStmt(stmt, env);
      if (signal) return signal;
    }
    return null;
  }

  /* ════════════════════════════════════════════
     STATEMENTS
     ════════════════════════════════════════════ */
  private execStmt(
    stmt: StmtNode,
    env: Environment
  ): ReturnSignal | BreakSignal | ContinueSignal | null {
    switch (stmt.type) {
      case 'VarDecl':      return this.execVarDecl(stmt, env);
      case 'ShortDecl':    return this.execShortDecl(stmt, env);
      case 'Assignment':   return this.execAssignment(stmt, env);
      case 'CompoundAssign': return this.execCompoundAssign(stmt, env);
      case 'IfStmt':       return this.execIf(stmt, env);
      case 'ForStmt':      return this.execFor(stmt, env);
      case 'SwitchStmt':   return this.execSwitch(stmt, env);
      case 'ReturnStmt':   return this.execReturn(stmt, env);
      case 'BreakStmt': {
        if (this.insideLoop === 0 && this.insideSwitch === 0) {
          this.semError('break fuera de un ciclo o switch', stmt.line, stmt.col);
        }
        return new BreakSignal();
      }
      case 'ContinueStmt': {
        if (this.insideLoop === 0) {
          this.semError('continue fuera de un ciclo', stmt.line, stmt.col);
        }
        return new ContinueSignal();
      }
      case 'ExprStmt':     this.evalExpr(stmt.expr, env); return null;
      case 'Block':        return this.execBlock(stmt, env);
    }
  }

  private execVarDecl(stmt: VarDeclNode, env: Environment): null {
    if (env.getOwn(stmt.id)) {
      this.semError(`Variable '${stmt.id}' ya declarada en este ámbito`, stmt.line, stmt.col);
      return null;
    }
    let val: GoValue;
    if (stmt.value) {
      const evaluated = this.evalExpr(stmt.value, env);
      val = this.coerceAssign(evaluated, stmt.dataType, stmt.line, stmt.col);
    } else {
      val = defaultValue(stmt.dataType);
    }
    env.define(stmt.id, val);
    this.recordSymbol(stmt.id, 'Variable', stmt.dataType, this.currentScope, stmt.line, stmt.col);
    return null;
  }

  private execShortDecl(stmt: ShortDeclNode, env: Environment): null {
    if (env.getOwn(stmt.id)) {
      this.semError(`Variable '${stmt.id}' ya declarada en este ámbito`, stmt.line, stmt.col);
      return null;
    }
    const val = this.evalExpr(stmt.value, env);
    env.define(stmt.id, val);
    this.recordSymbol(stmt.id, 'Variable', val.dataType, this.currentScope, stmt.line, stmt.col);
    return null;
  }

  private execAssignment(stmt: AssignmentNode, env: Environment): null {
    const newVal = this.evalExpr(stmt.value, env);
    const target = stmt.target;

    if (target.type === 'Identifier') {
      const existing = env.get(target.name);
      if (!existing) {
        this.semError(`Variable '${target.name}' no declarada`, target.line, target.col);
        return null;
      }
      const coerced = this.coerceAssign(newVal, existing.dataType, stmt.line, stmt.col);
      env.set(target.name, coerced);
    } else if (target.type === 'IndexAccess') {
      this.assignIndex(target, newVal, env);
    } else if (target.type === 'MatrixAccess') {
      this.assignMatrix(target, newVal, env);
    } else if (target.type === 'AttributeAccess') {
      this.assignAttribute(target, newVal, env);
    }
    return null;
  }

  private assignIndex(target: IndexAccessNode, newVal: GoValue, env: Environment): void {
    const obj = this.evalExpr(target.object, env);
    const idx = this.evalExpr(target.index, env);
    if (!Array.isArray(obj.value)) {
      this.semError('El objeto no es un slice', target.line, target.col); return;
    }
    const arr = obj.value as GoValue[];
    const i = idx.value as number;
    if (i < 0 || i >= arr.length) {
      this.semError(`Índice ${i} fuera de rango (largo: ${arr.length})`, target.line, target.col); return;
    }
    arr[i] = newVal;
  }

  private assignMatrix(target: MatrixAccessNode, newVal: GoValue, env: Environment): void {
    const obj = this.evalExpr(target.object, env);
    const row = this.evalExpr(target.row, env);
    const col = this.evalExpr(target.colExpr, env);
    if (!Array.isArray(obj.value)) {
      this.semError('El objeto no es una matriz', target.line, target.col); return;
    }
    const matrix = obj.value as GoValue[];
    const r = row.value as number;
    const c = col.value as number;
    if (r < 0 || r >= matrix.length) {
      this.semError(`Fila ${r} fuera de rango`, target.line, target.col); return;
    }
    const rowArr = matrix[r].value as GoValue[];
    if (c < 0 || c >= rowArr.length) {
      this.semError(`Columna ${c} fuera de rango`, target.line, target.col); return;
    }
    rowArr[c] = newVal;
  }

  private assignAttribute(target: AttributeAccessNode, newVal: GoValue, env: Environment): void {
    const obj = this.evalExpr(target.object, env);
    if (typeof obj.value !== 'object' || obj.value === null || Array.isArray(obj.value)) {
      this.semError('El objeto no es un struct', target.line, target.col); return;
    }
    (obj.value as Record<string, GoValue>)[target.field] = newVal;
  }

  private execCompoundAssign(stmt: CompoundAssignNode, env: Environment): null {
    const existing = env.get(stmt.id);
    if (!existing) {
      this.semError(`Variable '${stmt.id}' no declarada`, stmt.line, stmt.col);
      return null;
    }
    const rhs = this.evalExpr(stmt.value, env);
    const result = stmt.op === '+='
      ? applyAdd(existing.value, existing.dataType, rhs.value, rhs.dataType)
      : applySub(existing.value, existing.dataType, rhs.value, rhs.dataType);

    if (!result) {
      this.semError(
        `Operación '${stmt.op}' no válida entre '${existing.dataType}' y '${rhs.dataType}'`,
        stmt.line, stmt.col
      );
      return null;
    }
    env.set(stmt.id, result as GoValue);
    return null;
  }

  private execIf(stmt: IfStmtNode, env: Environment): ReturnSignal | BreakSignal | ContinueSignal | null {
    const cond = this.evalExpr(stmt.condition, env);
    if (cond.value) return this.execBlock(stmt.then, env);

    for (const elif of stmt.elseIfs) {
      const elifCond = this.evalExpr(elif.condition, env);
      if (elifCond.value) return this.execBlock(elif.body, env);
    }

    if (stmt.else) return this.execBlock(stmt.else, env);
    return null;
  }

  private execFor(stmt: ForStmtNode, env: Environment): ReturnSignal | null {
    this.insideLoop++;
    try {
      if (stmt.form === 'condition') {
        while (true) {
          const cond = this.evalExpr(stmt.condition!, env);
          if (!cond.value) break;
          const sig = this.execBlock(stmt.body, env);
          if (sig instanceof ReturnSignal) return sig;
          if (sig instanceof BreakSignal) break;
        }
      } else if (stmt.form === 'classic') {
        const loopEnv = env.child(this.currentScope);
        if (stmt.init) this.execStmt(stmt.init, loopEnv);
        while (true) {
          const cond = this.evalExpr(stmt.condition!, loopEnv);
          if (!cond.value) break;
          const sig = this.execBlock(stmt.body, loopEnv);
          if (sig instanceof ReturnSignal) return sig;
          if (sig instanceof BreakSignal) break;
          if (stmt.post) this.execStmt(stmt.post, loopEnv);
        }
      } else if (stmt.form === 'range') {
        const iter = this.evalExpr(stmt.iterable!, env);
        if (!Array.isArray(iter.value)) {
          this.semError('range requiere un slice', stmt.line, stmt.col);
          return null;
        }
        const arr = iter.value as GoValue[];
        for (let i = 0; i < arr.length; i++) {
          const loopEnv = env.child(this.currentScope);
          loopEnv.define(stmt.indexVar!, { value: i, dataType: 'int' });
          loopEnv.define(stmt.valueVar!, arr[i]);
          const sig = this.execBlock(stmt.body, loopEnv);
          if (sig instanceof ReturnSignal) return sig;
          if (sig instanceof BreakSignal) break;
        }
      }
    } finally {
      this.insideLoop--;
    }
    return null;
  }

  private execSwitch(stmt: SwitchStmtNode, env: Environment): ReturnSignal | null {
    this.insideSwitch++;
    try {
      const subject = this.evalExpr(stmt.expr, env);
      for (const clause of stmt.cases) {
        if (clause.isDefault) continue; // handle default at the end
        const caseVal = this.evalExpr(clause.value!, env);
        if (this.areEqual(subject, caseVal)) {
          return this.execCaseBody(clause.body, env);
        }
      }
      const defaultClause = stmt.cases.find(c => c.isDefault);
      if (defaultClause) return this.execCaseBody(defaultClause.body, env);
    } finally {
      this.insideSwitch--;
    }
    return null;
  }

  private execCaseBody(body: StmtNode[], env: Environment): ReturnSignal | null {
    const caseEnv = env.child(this.currentScope);
    for (const s of body) {
      const sig = this.execStmt(s, caseEnv);
      if (sig instanceof ReturnSignal) return sig;
      if (sig instanceof BreakSignal) return null; // explicit break
    }
    return null; // implicit break at end of case
  }

  private execReturn(stmt: ReturnStmtNode, env: Environment): ReturnSignal {
    const val = stmt.value ? this.evalExpr(stmt.value, env) : null;
    const expected = this.currentFuncReturnType;
    if (expected && expected !== 'nil') {
      if (!val) {
        this.semError(`La función debe retornar un valor de tipo '${expected}'`, stmt.line, stmt.col);
      } else if (val.dataType !== expected) {
        /* allow int→float64 */
        if (!(expected === 'float64' && (val.dataType === 'int' || val.dataType === 'rune'))) {
          this.semError(
            `Return de tipo '${val.dataType}' no coincide con el tipo de retorno '${expected}'`,
            stmt.line, stmt.col
          );
        }
      }
    } else if (!expected && val) {
      this.semError('La función no debe retornar un valor', stmt.line, stmt.col);
    }
    return new ReturnSignal(val);
  }

  /* ════════════════════════════════════════════
     EXPRESSIONS
     ════════════════════════════════════════════ */
  private evalExpr(expr: ExprNode, env: Environment): GoValue {
    switch (expr.type) {
      case 'Literal':         return this.evalLiteral(expr);
      case 'Identifier':      return this.evalIdentifier(expr, env);
      case 'BinaryExpr':      return this.evalBinary(expr, env);
      case 'UnaryExpr':       return this.evalUnary(expr, env);
      case 'FuncCall':        return this.evalFuncCall(expr, env);
      case 'BuiltinCall':     return this.evalBuiltin(expr, env);
      case 'SliceExpr':       return this.evalSlice(expr, env);
      case 'MatrixExpr':      return this.evalMatrix(expr, env);
      case 'StructInst':      return this.evalStructInst(expr, env);
      case 'IndexAccess':     return this.evalIndexAccess(expr, env);
      case 'MatrixAccess':    return this.evalMatrixAccess(expr, env);
      case 'AttributeAccess': return this.evalAttributeAccess(expr, env);
    }
  }

  private evalLiteral(expr: LiteralNode): GoValue {
    return { value: expr.value, dataType: expr.dataType };
  }

  private evalIdentifier(expr: IdentifierNode, env: Environment): GoValue {
    const val = env.get(expr.name);
    if (!val) {
      this.semError(`Variable '${expr.name}' no declarada`, expr.line, expr.col);
      return { value: 0, dataType: 'int' };
    }
    return val;
  }

  private evalBinary(expr: BinaryExprNode, env: Environment): GoValue {
    const left  = this.evalExpr(expr.left, env);
    const right = this.evalExpr(expr.right, env);

    switch (expr.op) {
      case '+': {
        const r = applyAdd(left.value, left.dataType, right.value, right.dataType);
        if (!r) { this.semError(`Operación '+' no válida entre '${left.dataType}' y '${right.dataType}'`, expr.line, expr.col); return left; }
        return r as GoValue;
      }
      case '-': {
        const r = applySub(left.value, left.dataType, right.value, right.dataType);
        if (!r) { this.semError(`Operación '-' no válida entre '${left.dataType}' y '${right.dataType}'`, expr.line, expr.col); return left; }
        return r as GoValue;
      }
      case '*': {
        const r = applyMul(left.value, left.dataType, right.value, right.dataType);
        if (!r) { this.semError(`Operación '*' no válida entre '${left.dataType}' y '${right.dataType}'`, expr.line, expr.col); return left; }
        return r as GoValue;
      }
      case '/': {
        if (Number(right.value) === 0) { this.semError('División entre cero', expr.line, expr.col); return { value: 0, dataType: 'int' }; }
        const r = applyDiv(left.value, left.dataType, right.value, right.dataType);
        if (!r) { this.semError(`Operación '/' no válida entre '${left.dataType}' y '${right.dataType}'`, expr.line, expr.col); return left; }
        return r as GoValue;
      }
      case '%': {
        const r = applyMod(left.value, left.dataType, right.value, right.dataType);
        if (!r) { this.semError(`Operación '%' solo válida entre int e int`, expr.line, expr.col); return { value: 0, dataType: 'int' }; }
        return r as GoValue;
      }
      case '==': return { value: this.areEqual(left, right), dataType: 'bool' };
      case '!=': return { value: !this.areEqual(left, right), dataType: 'bool' };
      case '<':  return { value: toNumeric(left.value, left.dataType) <  toNumeric(right.value, right.dataType), dataType: 'bool' };
      case '<=': return { value: toNumeric(left.value, left.dataType) <= toNumeric(right.value, right.dataType), dataType: 'bool' };
      case '>':  return { value: toNumeric(left.value, left.dataType) >  toNumeric(right.value, right.dataType), dataType: 'bool' };
      case '>=': return { value: toNumeric(left.value, left.dataType) >= toNumeric(right.value, right.dataType), dataType: 'bool' };
      case '&&': {
        if (left.dataType !== 'bool' || right.dataType !== 'bool') {
          this.semError(`'&&' requiere operandos bool, se obtuvo '${left.dataType}' y '${right.dataType}'`, expr.line, expr.col);
        }
        return { value: Boolean(left.value) && Boolean(right.value), dataType: 'bool' };
      }
      case '||': {
        if (left.dataType !== 'bool' || right.dataType !== 'bool') {
          this.semError(`'||' requiere operandos bool, se obtuvo '${left.dataType}' y '${right.dataType}'`, expr.line, expr.col);
        }
        return { value: Boolean(left.value) || Boolean(right.value), dataType: 'bool' };
      }
    }
  }

  private evalUnary(expr: UnaryExprNode, env: Environment): GoValue {
    const operand = this.evalExpr(expr.operand, env);
    if (expr.op === '!') {
      if (operand.dataType !== 'bool') {
        this.semError(`'!' requiere operando bool, se obtuvo '${operand.dataType}'`, expr.line, expr.col);
      }
      return { value: !operand.value, dataType: 'bool' };
    }
    if (expr.op === '-') {
      if (operand.dataType === 'int' || operand.dataType === 'rune') return { value: -(operand.value as number), dataType: operand.dataType };
      if (operand.dataType === 'float64') return { value: -(operand.value as number), dataType: 'float64' };
      this.semError(`Negación unaria no válida para tipo '${operand.dataType}'`, expr.line, expr.col);
    }
    return operand;
  }

  private evalFuncCall(expr: FuncCallNode, env: Environment): GoValue {
    const fn = this.functions.get(expr.name);
    if (!fn) {
      this.semError(`Función '${expr.name}' no declarada`, expr.line, expr.col);
      return { value: null, dataType: 'nil' };
    }
    if (expr.args.length !== fn.params.length) {
      this.semError(
        `Función '${expr.name}' espera ${fn.params.length} argumento(s), se pasaron ${expr.args.length}`,
        expr.line, expr.col
      );
      return { value: null, dataType: 'nil' };
    }
    const args = expr.args.map(a => this.evalExpr(a, env));
    const result = this.executeFunc(fn, args, env);
    return result ?? { value: null, dataType: 'nil' };
  }

  private evalBuiltin(expr: BuiltinCallNode, env: Environment): GoValue {
    const args = expr.args.map(a => this.evalExpr(a, env));

    switch (expr.name) {
      case 'fmt.Println': {
        const parts = args.map(formatValue);
        this.output += (parts.length ? parts.join(' ') : '') + '\n';
        return { value: null, dataType: 'nil' };
      }
      case 'len': {
        if (Array.isArray(args[0].value)) {
          return { value: (args[0].value as GoValue[]).length, dataType: 'int' };
        }
        if (args[0].dataType === 'string') {
          return { value: String(args[0].value).length, dataType: 'int' };
        }
        this.semError('len() requiere un slice o string', expr.line, expr.col);
        return { value: 0, dataType: 'int' };
      }
      case 'append': {
        if (!Array.isArray(args[0].value)) {
          this.semError('append() requiere un slice como primer argumento', expr.line, expr.col);
          return args[0];
        }
        const newArr = [...(args[0].value as GoValue[]), args[1]];
        return { value: newArr, dataType: args[0].dataType };
      }
      case 'slices.Index': {
        if (!Array.isArray(args[0].value)) {
          this.semError('slices.Index() requiere un slice', expr.line, expr.col);
          return { value: -1, dataType: 'int' };
        }
        const arr = args[0].value as GoValue[];
        const target = args[1];
        const idx = arr.findIndex(el => this.areEqual(el, target));
        return { value: idx, dataType: 'int' };
      }
      case 'strings.Join': {
        if (!Array.isArray(args[0].value)) {
          this.semError('strings.Join() requiere un []string', expr.line, expr.col);
          return { value: '', dataType: 'string' };
        }
        const arr = args[0].value as GoValue[];
        const sep = args[1].value as string;
        return { value: arr.map(el => String(el.value)).join(sep), dataType: 'string' };
      }
      case 'strconv.Atoi': {
        const s = String(args[0].value);
        if (s.includes('.')) {
          this.semError(`strconv.Atoi: '${s}' no es un entero`, expr.line, expr.col);
          return { value: 0, dataType: 'int' };
        }
        const n = parseInt(s, 10);
        if (isNaN(n)) {
          this.semError(`strconv.Atoi: no se puede convertir '${s}' a int`, expr.line, expr.col);
          return { value: 0, dataType: 'int' };
        }
        return { value: n, dataType: 'int' };
      }
      case 'strconv.ParseFloat': {
        const s = String(args[0].value);
        const n = parseFloat(s);
        if (isNaN(n)) {
          this.semError(`strconv.ParseFloat: no se puede convertir '${s}' a float64`, expr.line, expr.col);
          return { value: 0.0, dataType: 'float64' };
        }
        return { value: n, dataType: 'float64' };
      }
      case 'reflect.TypeOf': {
        return { value: args[0].dataType, dataType: 'string' };
      }
    }
  }

  private evalSlice(expr: SliceExprNode, env: Environment): GoValue {
    const elements = expr.elements.map(e => this.evalExpr(e, env));
    return { value: elements, dataType: `[]${expr.elementType}` as GoType };
  }

  private evalMatrix(expr: MatrixExprNode, env: Environment): GoValue {
    const rows = expr.rows.map(row => {
      const rowVals = row.map(e => this.evalExpr(e, env));
      return { value: rowVals, dataType: `[]${expr.elementType}` as GoType };
    });
    return { value: rows, dataType: `[][]${expr.elementType}` as GoType };
  }

  private evalStructInst(expr: StructInstNode, env: Environment): GoValue {
    const structDef = this.structs.get(expr.structName);
    if (!structDef) {
      this.semError(`Struct '${expr.structName}' no declarado`, expr.line, expr.col);
      return { value: null, dataType: 'nil' };
    }
    const obj: Record<string, GoValue> = {};
    for (const field of structDef.fields) {
      obj[field.name] = defaultValue(field.dataType);
    }
    for (const fa of expr.fields) {
      if (!(fa.name in obj)) {
        this.semError(`Campo '${fa.name}' no existe en struct '${expr.structName}'`, expr.line, expr.col);
        continue;
      }
      obj[fa.name] = this.evalExpr(fa.value, env);
    }
    return { value: obj, dataType: expr.structName };
  }

  private evalIndexAccess(expr: IndexAccessNode, env: Environment): GoValue {
    const obj = this.evalExpr(expr.object, env);
    const idx = this.evalExpr(expr.index, env);
    if (idx.dataType !== 'int' && idx.dataType !== 'rune') {
      this.semError(`El índice debe ser de tipo int, se obtuvo '${idx.dataType}'`, expr.line, expr.col);
    }
    if (!Array.isArray(obj.value)) {
      this.semError('El objeto no es un slice', expr.line, expr.col);
      return { value: 0, dataType: 'int' };
    }
    const arr = obj.value as GoValue[];
    const i = idx.value as number;
    if (i < 0 || i >= arr.length) {
      this.semError(`Índice ${i} fuera de rango (largo: ${arr.length})`, expr.line, expr.col);
      return { value: 0, dataType: 'int' };
    }
    return arr[i];
  }

  private evalMatrixAccess(expr: MatrixAccessNode, env: Environment): GoValue {
    const obj = this.evalExpr(expr.object, env);
    const row = this.evalExpr(expr.row, env);
    const col = this.evalExpr(expr.colExpr, env);
    if (!Array.isArray(obj.value)) {
      this.semError('El objeto no es una matriz', expr.line, expr.col);
      return { value: 0, dataType: 'int' };
    }
    const matrix = obj.value as GoValue[];
    const r = row.value as number;
    if (r < 0 || r >= matrix.length) {
      this.semError(`Fila ${r} fuera de rango`, expr.line, expr.col);
      return { value: 0, dataType: 'int' };
    }
    const rowArr = matrix[r].value as GoValue[];
    const c = col.value as number;
    if (c < 0 || c >= rowArr.length) {
      this.semError(`Columna ${c} fuera de rango`, expr.line, expr.col);
      return { value: 0, dataType: 'int' };
    }
    return rowArr[c];
  }

  private evalAttributeAccess(expr: AttributeAccessNode, env: Environment): GoValue {
    const obj = this.evalExpr(expr.object, env);
    if (typeof obj.value !== 'object' || obj.value === null || Array.isArray(obj.value)) {
      this.semError(`'${expr.field}' no es un struct`, expr.line, expr.col);
      return { value: null, dataType: 'nil' };
    }
    const fields = obj.value as Record<string, GoValue>;
    if (!(expr.field in fields)) {
      this.semError(`Campo '${expr.field}' no existe en struct '${obj.dataType}'`, expr.line, expr.col);
      return { value: null, dataType: 'nil' };
    }
    return fields[expr.field];
  }

  /* ── Helpers ── */
  private areEqual(a: GoValue, b: GoValue): boolean {
    if (a.dataType === 'rune' || b.dataType === 'rune' ||
        a.dataType === 'int'  || b.dataType === 'int'  ||
        a.dataType === 'float64' || b.dataType === 'float64') {
      return Number(a.value) === Number(b.value);
    }
    return a.value === b.value;
  }

  /** Coerce a value to a target type, respecting int→float64 implicit conversion */
  private coerceAssign(val: GoValue, targetType: GoType, line: number, col: number): GoValue {
    if (val.dataType === targetType) return val;
    if (targetType === 'float64' && (val.dataType === 'int' || val.dataType === 'rune')) {
      return { value: Number(val.value), dataType: 'float64' };
    }
    this.semError(
      `No se puede asignar tipo '${val.dataType}' a variable de tipo '${targetType}'`,
      line, col
    );
    return val;
  }
}

/* ── Exported entry point ── */
export function execute(code: string): ExecuteResult {
  const errors: ErrorEntry[] = [];
  let ast: ProgramNode;

  /* Dynamic require so Jison-generated file is loaded at runtime */
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const parserModule = require('../grammar/parser.js') as {
    parser: { parse: (input: string) => ProgramNode; yy: Record<string, unknown> };
  };
  const parser = parserModule.parser;

  /* Attach error collector to parser */
  parser.yy.errors = errors;
  parser.yy.parseError = (msg: string, hash: { loc?: { first_line: number; first_column: number } }) => {
    errors.push({
      number: errors.length + 1,
      description: msg,
      line: hash?.loc?.first_line ?? 0,
      column: hash?.loc?.first_column ?? 0,
      type: 'Sintáctico',
    });
  };

  try {
    ast = parser.parse(code);
    ast.type = 'Program';
    ast.body = ast.body ?? (ast as unknown as ProgramNode[]);
  } catch (e) {
    /* If the parser throws (unrecoverable syntax error), still return what we have */
    return {
      output: '',
      errors: errors.length ? errors : [{
        number: 1,
        description: e instanceof Error ? e.message : String(e),
        line: 0, column: 0,
        type: 'Sintáctico',
      }],
      symbolTable: [],
      ast: '',
    };
  }

  const interpreter = new Interpreter(errors);
  return interpreter.run(ast);
}
