/* GoScript Grammar — Jison
   Structure: %lex section first, then parser grammar
*/

/* ════════════════════════════════════════════
   LEXER SECTION
   ════════════════════════════════════════════ */
%lex

%options flex

%%

\s+                   /* skip whitespace */
"//".+                /* skip single-line comment */
"/*"(.|\n|\r)*?"*/"   /* skip multi-line comment */

/* ── Float must come before int ── */
[0-9]+"."[0-9]+       { yytext = parseFloat(yytext); return 'FLOAT_LIT'; }
[0-9]+                { yytext = parseInt(yytext, 10); return 'INT_LIT'; }

/* ── String literal (double quotes) ── */
\"(\\.|[^\"\\])*\"    {
  yytext = yytext.slice(1, -1)
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\r/g, '\r')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\');
  return 'STRING_LIT';
}

/* ── Rune literal (single quotes) ── */
\'(\\.|[^\'\\])\'     {
  var inner = yytext.slice(1, -1);
  if (inner === '\\n') yytext = 10;
  else if (inner === '\\t') yytext = 9;
  else if (inner === '\\r') yytext = 13;
  else yytext = inner.charCodeAt(0);
  return 'RUNE_LIT';
}

/* ── Keywords (must come before ID) ── */
"func"        return 'FUNC';
"var"         return 'VAR';
"if"          return 'IF';
"else"        return 'ELSE';
"for"         return 'FOR';
"range"       return 'RANGE';
"switch"      return 'SWITCH';
"case"        return 'CASE';
"default"     return 'DEFAULT';
"return"      return 'RETURN';
"break"       return 'BREAK';
"continue"    return 'CONTINUE';
"struct"      return 'STRUCT';
"true"        return 'TRUE';
"false"       return 'FALSE';
"nil"         return 'NIL';

/* ── Types ── */
"int"         return 'INT_TYPE';
"float64"     return 'FLOAT_TYPE';
"string"      return 'STRING_TYPE';
"bool"        return 'BOOL_TYPE';
"rune"        return 'RUNE_TYPE';

/* ── Built-in namespaces ── */
"fmt"         return 'FMT';
"strconv"     return 'STRCONV';
"reflect"     return 'REFLECT';
"slices"      return 'SLICES';
"strings"     return 'STRINGS';
"len"         return 'LEN';
"append"      return 'APPEND';

/* ── Built-in method names ── */
"Println"     return 'PRINTLN';
"Atoi"        return 'ATOI';
"ParseFloat"  return 'PARSEFLOAT';
"TypeOf"      return 'TYPEOF';
"Index"       return 'INDEX';
"Join"        return 'JOIN';

/* ── Identifiers ── */
[a-zA-Z_][a-zA-Z0-9_]*   return 'ID';

/* ── Two-char operators (must come before single-char) ── */
":="          return 'DECLARE_ASSIGN';
"+="          return 'PLUS_ASSIGN';
"-="          return 'MINUS_ASSIGN';
"++"          return 'INCREMENT';
"--"          return 'DECREMENT';
"=="          return 'EQ';
"!="          return 'NEQ';
"<="          return 'LTE';
">="          return 'GTE';
"&&"          return 'AND';
"||"          return 'OR';

/* ── Single-char operators ── */
"="           return 'ASSIGN';
"+"           return 'PLUS';
"-"           return 'MINUS';
"*"           return 'TIMES';
"/"           return 'DIV';
"%"           return 'MOD';
"<"           return 'LT';
">"           return 'GT';
"!"           return 'NOT';

/* ── Punctuation ── */
"{"           return 'LBRACE';
"}"           return 'RBRACE';
"("           return 'LPAREN';
")"           return 'RPAREN';
"["           return 'LBRACKET';
"]"           return 'RBRACKET';
","           return 'COMMA';
"."           return 'DOT';
";"           return 'SEMICOLON';
":"           return 'COLON';

<<EOF>>       return 'EOF';

.             {
  if (typeof yy.errors !== 'undefined') {
    yy.errors.push({
      number: yy.errors.length + 1,
      description: 'El caracter "' + yytext + '" no pertenece al lenguaje',
      line: yylloc.first_line,
      column: yylloc.first_column,
      type: 'Lexico'
    });
  }
}

/lex

/* ════════════════════════════════════════════
   PARSER SECTION
   ════════════════════════════════════════════ */

/* Operator precedence — lowest to highest */
%right    ASSIGN PLUS_ASSIGN MINUS_ASSIGN
%left     OR
%left     AND
%left     EQ NEQ
%left     LT LTE GT GTE
%left     PLUS MINUS
%left     TIMES DIV MOD
%right    NOT UMINUS
%left     LBRACKET DOT

%start program

%%

/* ════════════════════════════════════════════
   TOP-LEVEL PROGRAM
   ════════════════════════════════════════════ */
program
  : declaration_list EOF
    { return $1; }
  ;

declaration_list
  : declaration_list declaration  { $$ = $1; $$.push($2); }
  | /* empty */                   { $$ = []; }
  ;

declaration
  : func_decl   { $$ = $1; }
  | struct_decl { $$ = $1; }
  ;

/* ════════════════════════════════════════════
   STRUCT DECLARATION
   ════════════════════════════════════════════ */
struct_decl
  : STRUCT ID LBRACE field_list RBRACE
    { $$ = { type: 'StructDecl', name: $2, fields: $4, line: @1.first_line, col: @1.first_column }; }
  ;

field_list
  : field_list field  { $$ = $1; $$.push($2); }
  | field             { $$ = [$1]; }
  ;

field
  : type_expr ID SEMICOLON
    { $$ = { name: $2, dataType: $1, line: @2.first_line, col: @2.first_column }; }
  | type_expr ID
    { $$ = { name: $2, dataType: $1, line: @2.first_line, col: @2.first_column }; }
  ;

/* ════════════════════════════════════════════
   FUNCTION DECLARATION
   ════════════════════════════════════════════ */
func_decl
  : FUNC ID LPAREN param_list RPAREN type_expr block
    { $$ = { type: 'FuncDecl', name: $2, params: $4, returnType: $6, body: $7, line: @1.first_line, col: @1.first_column }; }
  | FUNC ID LPAREN param_list RPAREN block
    { $$ = { type: 'FuncDecl', name: $2, params: $4, returnType: null, body: $6, line: @1.first_line, col: @1.first_column }; }
  ;

param_list
  : param_list COMMA param  { $$ = $1; $$.push($3); }
  | param                   { $$ = [$1]; }
  | /* empty */             { $$ = []; }
  ;

param
  : ID type_expr
    { $$ = { name: $1, dataType: $2, line: @1.first_line, col: @1.first_column }; }
  ;

/* ════════════════════════════════════════════
   TYPES
   ════════════════════════════════════════════ */
type_expr
  : INT_TYPE     { $$ = 'int'; }
  | FLOAT_TYPE   { $$ = 'float64'; }
  | STRING_TYPE  { $$ = 'string'; }
  | BOOL_TYPE    { $$ = 'bool'; }
  | RUNE_TYPE    { $$ = 'rune'; }
  | ID           { $$ = $1; }
  | LBRACKET RBRACKET type_expr       { $$ = '[]' + $3; }
  | LBRACKET RBRACKET LBRACKET RBRACKET type_expr  { $$ = '[][]' + $5; }
  ;

/* ════════════════════════════════════════════
   BLOCK
   ════════════════════════════════════════════ */
block
  : LBRACE stmt_list RBRACE
    { $$ = { type: 'Block', body: $2, line: @1.first_line, col: @1.first_column }; }
  ;

stmt_list
  : stmt_list stmt  { $$ = $1; $$.push($2); }
  | /* empty */     { $$ = []; }
  ;

/* ════════════════════════════════════════════
   STATEMENTS
   ════════════════════════════════════════════ */
stmt
  : var_decl           { $$ = $1; }
  | short_decl         { $$ = $1; }
  | typed_struct_decl  { $$ = $1; }
  | assignment         { $$ = $1; }
  | compound_assign    { $$ = $1; }
  | if_stmt            { $$ = $1; }
  | for_stmt           { $$ = $1; }
  | switch_stmt        { $$ = $1; }
  | return_stmt        { $$ = $1; }
  | break_stmt         { $$ = $1; }
  | continue_stmt      { $$ = $1; }
  | expr_stmt          { $$ = $1; }
  | block              { $$ = $1; }
  | increment_stmt     { $$ = $1; }
  ;

/* TypeName varName = { field: val, ... }  — spec syntax for struct instantiation */
typed_struct_decl
  : ID ID ASSIGN LBRACE field_assign_list RBRACE
    { $$ = { type: 'ShortDecl', id: $2, value: { type: 'StructInst', structName: $1, fields: $5, line: @1.first_line, col: @1.first_column }, line: @1.first_line, col: @1.first_column }; }
  ;

var_decl
  : VAR ID type_expr
    { $$ = { type: 'VarDecl', id: $2, dataType: $3, value: null, line: @1.first_line, col: @1.first_column }; }
  | VAR ID type_expr ASSIGN expr
    { $$ = { type: 'VarDecl', id: $2, dataType: $3, value: $5, line: @1.first_line, col: @1.first_column }; }
  ;

short_decl
  : ID DECLARE_ASSIGN expr
    { $$ = { type: 'ShortDecl', id: $1, value: $3, line: @1.first_line, col: @1.first_column }; }
  ;

assignment
  : ID ASSIGN expr
    { $$ = { type: 'Assignment', target: { type: 'Identifier', name: $1, line: @1.first_line, col: @1.first_column }, value: $3, line: @1.first_line, col: @1.first_column }; }
  | ID LBRACKET expr RBRACKET ASSIGN expr
    { $$ = { type: 'Assignment', target: { type: 'IndexAccess', object: { type: 'Identifier', name: $1, line: @1.first_line, col: @1.first_column }, index: $3, line: @1.first_line, col: @1.first_column }, value: $6, line: @1.first_line, col: @1.first_column }; }
  | ID LBRACKET expr RBRACKET LBRACKET expr RBRACKET ASSIGN expr
    { $$ = { type: 'Assignment', target: { type: 'MatrixAccess', object: { type: 'Identifier', name: $1, line: @1.first_line, col: @1.first_column }, row: $3, colExpr: $6, line: @1.first_line, col: @1.first_column }, value: $9, line: @1.first_line, col: @1.first_column }; }
  | ID DOT ID ASSIGN expr
    { $$ = { type: 'Assignment', target: { type: 'AttributeAccess', object: { type: 'Identifier', name: $1, line: @1.first_line, col: @1.first_column }, field: $3, line: @1.first_line, col: @1.first_column }, value: $5, line: @1.first_line, col: @1.first_column }; }
  ;

compound_assign
  : ID PLUS_ASSIGN expr
    { $$ = { type: 'CompoundAssign', op: '+=', id: $1, value: $3, line: @1.first_line, col: @1.first_column }; }
  | ID MINUS_ASSIGN expr
    { $$ = { type: 'CompoundAssign', op: '-=', id: $1, value: $3, line: @1.first_line, col: @1.first_column }; }
  ;

increment_stmt
  : ID INCREMENT
    { $$ = { type: 'CompoundAssign', op: '+=', id: $1, value: { type: 'Literal', value: 1, dataType: 'int', line: @2.first_line, col: @2.first_column }, line: @1.first_line, col: @1.first_column }; }
  | ID DECREMENT
    { $$ = { type: 'CompoundAssign', op: '-=', id: $1, value: { type: 'Literal', value: 1, dataType: 'int', line: @2.first_line, col: @2.first_column }, line: @1.first_line, col: @1.first_column }; }
  ;

/* ════════════════════════════════════════════
   CONTROL FLOW
   ════════════════════════════════════════════ */
if_stmt
  : IF cond_expr block
    { $$ = { type: 'IfStmt', condition: $2, then: $3, elseIfs: [], else: null, line: @1.first_line, col: @1.first_column }; }
  | IF cond_expr block else_chain
    { $$ = { type: 'IfStmt', condition: $2, then: $3, elseIfs: $4.elseIfs, else: $4.else, line: @1.first_line, col: @1.first_column }; }
  | IF LPAREN expr RPAREN block
    { $$ = { type: 'IfStmt', condition: $3, then: $5, elseIfs: [], else: null, line: @1.first_line, col: @1.first_column }; }
  | IF LPAREN expr RPAREN block else_chain
    { $$ = { type: 'IfStmt', condition: $3, then: $5, elseIfs: $6.elseIfs, else: $6.else, line: @1.first_line, col: @1.first_column }; }
  ;

else_chain
  : ELSE IF cond_expr block
    { $$ = { elseIfs: [{ condition: $3, body: $4, line: @2.first_line, col: @2.first_column }], else: null }; }
  | ELSE IF cond_expr block else_chain
    { $$ = { elseIfs: [{ condition: $3, body: $4, line: @2.first_line, col: @2.first_column }].concat($5.elseIfs), else: $5.else }; }
  | ELSE IF LPAREN expr RPAREN block
    { $$ = { elseIfs: [{ condition: $4, body: $6, line: @2.first_line, col: @2.first_column }], else: null }; }
  | ELSE IF LPAREN expr RPAREN block else_chain
    { $$ = { elseIfs: [{ condition: $4, body: $6, line: @2.first_line, col: @2.first_column }].concat($7.elseIfs), else: $7.else }; }
  | ELSE block
    { $$ = { elseIfs: [], else: $2 }; }
  ;

for_stmt
  : FOR cond_expr block
    { $$ = { type: 'ForStmt', form: 'condition', condition: $2, body: $3, line: @1.first_line, col: @1.first_column }; }
  | FOR LPAREN expr RPAREN block
    { $$ = { type: 'ForStmt', form: 'condition', condition: $3, body: $5, line: @1.first_line, col: @1.first_column }; }
  | FOR for_init SEMICOLON expr SEMICOLON for_post block
    { $$ = { type: 'ForStmt', form: 'classic', init: $2, condition: $4, post: $6, body: $7, line: @1.first_line, col: @1.first_column }; }
  | FOR ID COMMA ID DECLARE_ASSIGN RANGE range_iterable block
    { $$ = { type: 'ForStmt', form: 'range', indexVar: $2, valueVar: $4, iterable: $7, body: $8, line: @1.first_line, col: @1.first_column }; }
  ;

for_init
  : short_decl  { $$ = $1; }
  | assignment  { $$ = $1; }
  ;

for_post
  : increment_stmt    { $$ = $1; }
  | compound_assign   { $$ = $1; }
  ;

/* range_iterable / cond primary: all primaries except struct_inst (avoids LBRACE ambiguity) */
range_iterable
  : INT_LIT
    { $$ = { type: 'Literal', value: $1, dataType: 'int', line: @1.first_line, col: @1.first_column }; }
  | FLOAT_LIT
    { $$ = { type: 'Literal', value: $1, dataType: 'float64', line: @1.first_line, col: @1.first_column }; }
  | STRING_LIT
    { $$ = { type: 'Literal', value: $1, dataType: 'string', line: @1.first_line, col: @1.first_column }; }
  | RUNE_LIT
    { $$ = { type: 'Literal', value: $1, dataType: 'rune', line: @1.first_line, col: @1.first_column }; }
  | TRUE
    { $$ = { type: 'Literal', value: true, dataType: 'bool', line: @1.first_line, col: @1.first_column }; }
  | FALSE
    { $$ = { type: 'Literal', value: false, dataType: 'bool', line: @1.first_line, col: @1.first_column }; }
  | NIL
    { $$ = { type: 'Literal', value: null, dataType: 'nil', line: @1.first_line, col: @1.first_column }; }
  | ID
    { $$ = { type: 'Identifier', name: $1, line: @1.first_line, col: @1.first_column }; }
  | func_call
    { $$ = $1; }
  | builtin_call
    { $$ = $1; }
  | slice_expr
    { $$ = $1; }
  | matrix_expr
    { $$ = $1; }
  | range_iterable LBRACKET expr RBRACKET
    { $$ = { type: 'IndexAccess', object: $1, index: $3, line: @1.first_line, col: @1.first_column }; }
  | range_iterable DOT ID
    { $$ = { type: 'AttributeAccess', object: $1, field: $3, line: @1.first_line, col: @1.first_column }; }
  | LPAREN expr RPAREN
    { $$ = $2; }
  ;

/* cond_expr: expr excluding struct_inst at top level (avoids LBRACE ambiguity) */
cond_expr
  : range_iterable { $$ = $1; }
  | cond_expr PLUS  cond_expr  { $$ = { type: 'BinaryExpr', op: '+',  left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | cond_expr MINUS cond_expr  { $$ = { type: 'BinaryExpr', op: '-',  left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | cond_expr TIMES cond_expr  { $$ = { type: 'BinaryExpr', op: '*',  left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | cond_expr DIV   cond_expr  { $$ = { type: 'BinaryExpr', op: '/',  left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | cond_expr MOD   cond_expr  { $$ = { type: 'BinaryExpr', op: '%',  left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | cond_expr EQ    cond_expr  { $$ = { type: 'BinaryExpr', op: '==', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | cond_expr NEQ   cond_expr  { $$ = { type: 'BinaryExpr', op: '!=', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | cond_expr LT    cond_expr  { $$ = { type: 'BinaryExpr', op: '<',  left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | cond_expr LTE   cond_expr  { $$ = { type: 'BinaryExpr', op: '<=', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | cond_expr GT    cond_expr  { $$ = { type: 'BinaryExpr', op: '>',  left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | cond_expr GTE   cond_expr  { $$ = { type: 'BinaryExpr', op: '>=', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | cond_expr AND   cond_expr  { $$ = { type: 'BinaryExpr', op: '&&', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | cond_expr OR    cond_expr  { $$ = { type: 'BinaryExpr', op: '||', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | NOT cond_expr              { $$ = { type: 'UnaryExpr', op: '!', operand: $2, line: @1.first_line, col: @1.first_column }; }
  | MINUS cond_expr %prec UMINUS { $$ = { type: 'UnaryExpr', op: '-', operand: $2, line: @1.first_line, col: @1.first_column }; }
  ;

switch_stmt
  : SWITCH cond_expr LBRACE case_list RBRACE
    { $$ = { type: 'SwitchStmt', expr: $2, cases: $4, line: @1.first_line, col: @1.first_column }; }
  ;

case_list
  : case_list case_clause  { $$ = $1; $$.push($2); }
  | /* empty */            { $$ = []; }
  ;

case_clause
  : CASE expr COLON stmt_list
    { $$ = { type: 'CaseClause', isDefault: false, value: $2, body: $4, line: @1.first_line, col: @1.first_column }; }
  | DEFAULT COLON stmt_list
    { $$ = { type: 'CaseClause', isDefault: true, value: null, body: $3, line: @1.first_line, col: @1.first_column }; }
  ;

return_stmt
  : RETURN expr
    { $$ = { type: 'ReturnStmt', value: $2, line: @1.first_line, col: @1.first_column }; }
  | RETURN
    { $$ = { type: 'ReturnStmt', value: null, line: @1.first_line, col: @1.first_column }; }
  ;

break_stmt
  : BREAK
    { $$ = { type: 'BreakStmt', line: @1.first_line, col: @1.first_column }; }
  ;

continue_stmt
  : CONTINUE
    { $$ = { type: 'ContinueStmt', line: @1.first_line, col: @1.first_column }; }
  ;

expr_stmt
  : expr
    { $$ = { type: 'ExprStmt', expr: $1, line: @1.first_line, col: @1.first_column }; }
  ;

/* ════════════════════════════════════════════
   EXPRESSIONS
   ════════════════════════════════════════════ */
expr
  : expr PLUS expr
    { $$ = { type: 'BinaryExpr', op: '+', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | expr MINUS expr
    { $$ = { type: 'BinaryExpr', op: '-', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | expr TIMES expr
    { $$ = { type: 'BinaryExpr', op: '*', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | expr DIV expr
    { $$ = { type: 'BinaryExpr', op: '/', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | expr MOD expr
    { $$ = { type: 'BinaryExpr', op: '%', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | expr EQ expr
    { $$ = { type: 'BinaryExpr', op: '==', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | expr NEQ expr
    { $$ = { type: 'BinaryExpr', op: '!=', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | expr LT expr
    { $$ = { type: 'BinaryExpr', op: '<', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | expr LTE expr
    { $$ = { type: 'BinaryExpr', op: '<=', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | expr GT expr
    { $$ = { type: 'BinaryExpr', op: '>', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | expr GTE expr
    { $$ = { type: 'BinaryExpr', op: '>=', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | expr AND expr
    { $$ = { type: 'BinaryExpr', op: '&&', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | expr OR expr
    { $$ = { type: 'BinaryExpr', op: '||', left: $1, right: $3, line: @1.first_line, col: @1.first_column }; }
  | NOT expr
    { $$ = { type: 'UnaryExpr', op: '!', operand: $2, line: @1.first_line, col: @1.first_column }; }
  | MINUS expr %prec UMINUS
    { $$ = { type: 'UnaryExpr', op: '-', operand: $2, line: @1.first_line, col: @1.first_column }; }
  | LPAREN expr RPAREN
    { $$ = $2; }
  | primary
    { $$ = $1; }
  ;

/* ════════════════════════════════════════════
   PRIMARY EXPRESSIONS
   ════════════════════════════════════════════ */
primary
  : INT_LIT
    { $$ = { type: 'Literal', value: $1, dataType: 'int', line: @1.first_line, col: @1.first_column }; }
  | FLOAT_LIT
    { $$ = { type: 'Literal', value: $1, dataType: 'float64', line: @1.first_line, col: @1.first_column }; }
  | STRING_LIT
    { $$ = { type: 'Literal', value: $1, dataType: 'string', line: @1.first_line, col: @1.first_column }; }
  | RUNE_LIT
    { $$ = { type: 'Literal', value: $1, dataType: 'rune', line: @1.first_line, col: @1.first_column }; }
  | TRUE
    { $$ = { type: 'Literal', value: true, dataType: 'bool', line: @1.first_line, col: @1.first_column }; }
  | FALSE
    { $$ = { type: 'Literal', value: false, dataType: 'bool', line: @1.first_line, col: @1.first_column }; }
  | NIL
    { $$ = { type: 'Literal', value: null, dataType: 'nil', line: @1.first_line, col: @1.first_column }; }
  | ID
    { $$ = { type: 'Identifier', name: $1, line: @1.first_line, col: @1.first_column }; }
  | func_call
    { $$ = $1; }
  | builtin_call
    { $$ = $1; }
  | slice_expr
    { $$ = $1; }
  | matrix_expr
    { $$ = $1; }
  | struct_inst
    { $$ = $1; }
  | primary LBRACKET expr RBRACKET
    { $$ = { type: 'IndexAccess', object: $1, index: $3, line: @1.first_line, col: @1.first_column }; }
  | primary LBRACKET expr RBRACKET LBRACKET expr RBRACKET
    { $$ = { type: 'MatrixAccess', object: $1, row: $3, colExpr: $6, line: @1.first_line, col: @1.first_column }; }
  | primary DOT ID
    { $$ = { type: 'AttributeAccess', object: $1, field: $3, line: @1.first_line, col: @1.first_column }; }
  ;

func_call
  : ID LPAREN arg_list RPAREN
    { $$ = { type: 'FuncCall', name: $1, args: $3, line: @1.first_line, col: @1.first_column }; }
  ;

arg_list
  : arg_list COMMA expr  { $$ = $1; $$.push($3); }
  | expr                 { $$ = [$1]; }
  | /* empty */          { $$ = []; }
  ;

/* ════════════════════════════════════════════
   BUILT-IN CALLS
   ════════════════════════════════════════════ */
builtin_call
  : FMT DOT PRINTLN LPAREN arg_list RPAREN
    { $$ = { type: 'BuiltinCall', name: 'fmt.Println', args: $5, line: @1.first_line, col: @1.first_column }; }
  | LEN LPAREN expr RPAREN
    { $$ = { type: 'BuiltinCall', name: 'len', args: [$3], line: @1.first_line, col: @1.first_column }; }
  | APPEND LPAREN expr COMMA expr RPAREN
    { $$ = { type: 'BuiltinCall', name: 'append', args: [$3, $5], line: @1.first_line, col: @1.first_column }; }
  | SLICES DOT INDEX LPAREN expr COMMA expr RPAREN
    { $$ = { type: 'BuiltinCall', name: 'slices.Index', args: [$5, $7], line: @1.first_line, col: @1.first_column }; }
  | STRINGS DOT JOIN LPAREN expr COMMA expr RPAREN
    { $$ = { type: 'BuiltinCall', name: 'strings.Join', args: [$5, $7], line: @1.first_line, col: @1.first_column }; }
  | STRCONV DOT ATOI LPAREN expr RPAREN
    { $$ = { type: 'BuiltinCall', name: 'strconv.Atoi', args: [$5], line: @1.first_line, col: @1.first_column }; }
  | STRCONV DOT PARSEFLOAT LPAREN expr RPAREN
    { $$ = { type: 'BuiltinCall', name: 'strconv.ParseFloat', args: [$5], line: @1.first_line, col: @1.first_column }; }
  | STRCONV DOT PARSEFLOAT LPAREN expr COMMA expr RPAREN
    { $$ = { type: 'BuiltinCall', name: 'strconv.ParseFloat', args: [$5, $7], line: @1.first_line, col: @1.first_column }; }
  | REFLECT DOT TYPEOF LPAREN expr RPAREN
    { $$ = { type: 'BuiltinCall', name: 'reflect.TypeOf', args: [$5], line: @1.first_line, col: @1.first_column }; }
  ;

/* ════════════════════════════════════════════
   SLICE / MATRIX / STRUCT LITERALS
   ════════════════════════════════════════════ */
slice_expr
  : LBRACKET RBRACKET type_expr LBRACE expr_list RBRACE
    { $$ = { type: 'SliceExpr', elementType: $3, elements: $5, line: @1.first_line, col: @1.first_column }; }
  | LBRACKET RBRACKET type_expr LBRACE RBRACE
    { $$ = { type: 'SliceExpr', elementType: $3, elements: [], line: @1.first_line, col: @1.first_column }; }
  ;

matrix_expr
  : LBRACKET RBRACKET LBRACKET RBRACKET type_expr LBRACE row_list RBRACE
    { $$ = { type: 'MatrixExpr', elementType: $5, rows: $7, line: @1.first_line, col: @1.first_column }; }
  ;

row_list
  : row_list COMMA LBRACE expr_list RBRACE  { $$ = $1; $$.push($4); }
  | LBRACE expr_list RBRACE                 { $$ = [$2]; }
  ;

expr_list
  : expr_list COMMA expr  { $$ = $1; $$.push($3); }
  | expr                  { $$ = [$1]; }
  ;

struct_inst
  : ID LBRACE field_assign_list RBRACE
    { $$ = { type: 'StructInst', structName: $1, fields: $3, line: @1.first_line, col: @1.first_column }; }
  ;

field_assign_list
  : field_assign_list COMMA field_assign  { $$ = $1; $$.push($3); }
  | field_assign                          { $$ = [$1]; }
  ;

field_assign
  : ID COLON expr
    { $$ = { name: $1, value: $3 }; }
  ;
