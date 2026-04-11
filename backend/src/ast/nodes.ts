/* AST Node type definitions for GoScript */

export type GoType =
  | 'int' | 'float64' | 'string' | 'bool' | 'rune' | 'nil'
  | `[]${string}` | `[][]${string}`
  | string; // struct names

export interface Position {
  line: number;
  col: number;
}

/* ── Top Level ── */
export interface ProgramNode extends Position {
  type: 'Program';
  body: (StructDeclNode | FuncDeclNode)[];
}

export interface StructDeclNode extends Position {
  type: 'StructDecl';
  name: string;
  fields: FieldNode[];
}

export interface FieldNode extends Position {
  name: string;
  dataType: GoType;
}

export interface FuncDeclNode extends Position {
  type: 'FuncDecl';
  name: string;
  params: ParamNode[];
  returnType: GoType | null;
  body: BlockNode;
}

export interface ParamNode extends Position {
  name: string;
  dataType: GoType;
}

/* ── Statements ── */
export interface BlockNode extends Position {
  type: 'Block';
  body: StmtNode[];
}

export interface VarDeclNode extends Position {
  type: 'VarDecl';
  id: string;
  dataType: GoType;
  value: ExprNode | null;
}

export interface ShortDeclNode extends Position {
  type: 'ShortDecl';
  id: string;
  value: ExprNode;
}

export interface AssignmentNode extends Position {
  type: 'Assignment';
  target: IdentifierNode | IndexAccessNode | MatrixAccessNode | AttributeAccessNode;
  value: ExprNode;
}

export interface CompoundAssignNode extends Position {
  type: 'CompoundAssign';
  op: '+=' | '-=';
  id: string;
  value: ExprNode;
}

export interface IfStmtNode extends Position {
  type: 'IfStmt';
  condition: ExprNode;
  then: BlockNode;
  elseIfs: { condition: ExprNode; body: BlockNode; line: number; col: number }[];
  else: BlockNode | null;
}

export interface ForStmtNode extends Position {
  type: 'ForStmt';
  form: 'condition' | 'classic' | 'range';
  // condition form
  condition?: ExprNode;
  // classic form
  init?: StmtNode;
  post?: StmtNode;
  // range form
  indexVar?: string;
  valueVar?: string;
  iterable?: ExprNode;
  body: BlockNode;
}

export interface SwitchStmtNode extends Position {
  type: 'SwitchStmt';
  expr: ExprNode;
  cases: CaseClauseNode[];
}

export interface CaseClauseNode extends Position {
  type: 'CaseClause';
  isDefault: boolean;
  value: ExprNode | null;
  body: StmtNode[];
}

export interface ReturnStmtNode extends Position {
  type: 'ReturnStmt';
  value: ExprNode | null;
}

export interface BreakStmtNode extends Position {
  type: 'BreakStmt';
}

export interface ContinueStmtNode extends Position {
  type: 'ContinueStmt';
}

export interface ExprStmtNode extends Position {
  type: 'ExprStmt';
  expr: ExprNode;
}

export type StmtNode =
  | VarDeclNode | ShortDeclNode | AssignmentNode | CompoundAssignNode
  | IfStmtNode | ForStmtNode | SwitchStmtNode
  | ReturnStmtNode | BreakStmtNode | ContinueStmtNode
  | ExprStmtNode | BlockNode;

/* ── Expressions ── */
export interface LiteralNode extends Position {
  type: 'Literal';
  value: number | string | boolean | null;
  dataType: GoType;
}

export interface IdentifierNode extends Position {
  type: 'Identifier';
  name: string;
}

export interface BinaryExprNode extends Position {
  type: 'BinaryExpr';
  op: '+' | '-' | '*' | '/' | '%' | '==' | '!=' | '<' | '<=' | '>' | '>=' | '&&' | '||';
  left: ExprNode;
  right: ExprNode;
}

export interface UnaryExprNode extends Position {
  type: 'UnaryExpr';
  op: '-' | '!';
  operand: ExprNode;
}

export interface FuncCallNode extends Position {
  type: 'FuncCall';
  name: string;
  args: ExprNode[];
}

export interface BuiltinCallNode extends Position {
  type: 'BuiltinCall';
  name:
    | 'fmt.Println' | 'len' | 'append'
    | 'slices.Index' | 'strings.Join'
    | 'strconv.Atoi' | 'strconv.ParseFloat'
    | 'reflect.TypeOf';
  args: ExprNode[];
}

export interface SliceExprNode extends Position {
  type: 'SliceExpr';
  elementType: GoType;
  elements: ExprNode[];
}

export interface MatrixExprNode extends Position {
  type: 'MatrixExpr';
  elementType: GoType;
  rows: ExprNode[][];
}

export interface StructInstNode extends Position {
  type: 'StructInst';
  structName: string;
  fields: { name: string; value: ExprNode }[];
}

export interface IndexAccessNode extends Position {
  type: 'IndexAccess';
  object: ExprNode;
  index: ExprNode;
}

export interface MatrixAccessNode extends Position {
  type: 'MatrixAccess';
  object: ExprNode;
  row: ExprNode;
  colExpr: ExprNode;
}

export interface AttributeAccessNode extends Position {
  type: 'AttributeAccess';
  object: ExprNode;
  field: string;
}

export type ExprNode =
  | LiteralNode | IdentifierNode
  | BinaryExprNode | UnaryExprNode
  | FuncCallNode | BuiltinCallNode
  | SliceExprNode | MatrixExprNode | StructInstNode
  | IndexAccessNode | MatrixAccessNode | AttributeAccessNode;

export type ASTNode = ProgramNode | StmtNode | ExprNode | StructDeclNode | FuncDeclNode;
