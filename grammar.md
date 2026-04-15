# GoScript — Gramática BNF

Gramática formal del lenguaje GoScript en notación BNF extendida.  
Notación: `[ ... ]` = opcional, `{ ... }` = cero o más veces, `|` = alternativa.

---

## Programa

```
<program>       ::= { <top_decl> }

<top_decl>      ::= <struct_decl>
                  | <func_decl>
```

---

## Declaraciones de Struct

```
<struct_decl>   ::= "struct" ID "{" { <field_decl> } "}"

<field_decl>    ::= ID <type>
```

---

## Declaraciones de Función

```
<func_decl>     ::= "func" ID "(" [ <param_list> ] ")" [ <type> ] <block>

<param_list>    ::= <param> { "," <param> }

<param>         ::= ID <type>
```

---

## Tipos

```
<type>          ::= "int"
                  | "float64"
                  | "string"
                  | "bool"
                  | "rune"
                  | "[" "]" <type>          /* slice */
                  | "[" "]" "[" "]" <type>  /* matrix */
                  | ID                      /* nombre de struct */
```

---

## Bloque y Sentencias

```
<block>         ::= "{" { <statement> } "}"

<statement>     ::= <var_decl>
                  | <short_decl>
                  | <assignment>
                  | <compound_assign>
                  | <increment_stmt>
                  | <if_stmt>
                  | <for_stmt>
                  | <switch_stmt>
                  | <return_stmt>
                  | "break"
                  | "continue"
                  | <expr_stmt>
                  | <block>
```

---

## Declaración de Variable

```
<var_decl>      ::= "var" ID <type>
                  | "var" ID <type> "=" <expr>

<short_decl>    ::= ID ":=" <expr>
```

---

## Asignación

```
<assignment>    ::= <assignable_target> "=" <expr>

<assignable_target>
                ::= ID
                  | <expr> "[" <expr> "]"
                  | <expr> "[" <expr> "]" "[" <expr> "]"
                  | <expr> "." ID

<compound_assign>
                ::= ID "+=" <expr>
                  | ID "-=" <expr>

<increment_stmt>
                ::= ID "++"
                  | ID "--"
```

---

## Sentencia If

```
<if_stmt>       ::= "if" "(" <expr> ")" <block> { <elseif_clause> } [ <else_clause> ]

<elseif_clause> ::= "else" "if" "(" <expr> ")" <block>

<else_clause>   ::= "else" <block>
```

---

## Sentencia For

```
<for_stmt>      ::= "for" "(" <expr> ")" <block>
                  | "for" "(" <for_init> ";" <expr> ";" <for_post> ")" <block>
                  | "for" ID "," ID ":=" "range" <expr> <block>

<for_init>      ::= <short_decl>
                  | <assignment>

<for_post>      ::= <increment_stmt>
                  | <assignment>
                  | <compound_assign>
```

---

## Sentencia Switch

```
<switch_stmt>   ::= "switch" <expr> "{" { <case_clause> } "}"

<case_clause>   ::= "case" <expr> ":" { <statement> }
                  | "default" ":" { <statement> }
```

Nota: Cada `case` tiene un `break` implícito (no hay fallthrough).

---

## Sentencia Return

```
<return_stmt>   ::= "return" [ <expr> ]
```

---

## Expresiones

```
<expr>          ::= <expr> "||" <expr>
                  | <expr> "&&" <expr>
                  | <expr> "==" <expr>
                  | <expr> "!=" <expr>
                  | <expr> "<"  <expr>
                  | <expr> "<=" <expr>
                  | <expr> ">"  <expr>
                  | <expr> ">=" <expr>
                  | <expr> "+"  <expr>
                  | <expr> "-"  <expr>
                  | <expr> "*"  <expr>
                  | <expr> "/"  <expr>
                  | <expr> "%"  <expr>
                  | "!" <expr>
                  | "-" <expr>              /* negación unaria */
                  | <expr> "[" <expr> "]"   /* acceso a slice */
                  | <expr> "[" <expr> "]" "[" <expr> "]"  /* acceso a matriz */
                  | <expr> "." ID           /* acceso a atributo */
                  | "(" <expr> ")"
                  | <literal>
                  | ID
                  | <func_call>
                  | <builtin_call>
                  | <slice_expr>
                  | <matrix_expr>
                  | <struct_inst>
```

Precedencia (de menor a mayor):

| Nivel | Operadores |
|-------|-----------|
| 1 (más baja) | `\|\|` |
| 2 | `&&` |
| 3 | `==` `!=` |
| 4 | `<` `<=` `>` `>=` |
| 5 | `+` `-` |
| 6 | `*` `/` `%` |
| 7 | `!` `-` (unario) |
| 8 (más alta) | `[]` `.` |

---

## Literales

```
<literal>       ::= INT_LIT
                  | FLOAT_LIT
                  | STRING_LIT
                  | RUNE_LIT
                  | "true"
                  | "false"
                  | "nil"
```

---

## Llamadas a Función

```
<func_call>     ::= ID "(" [ <arg_list> ] ")"

<arg_list>      ::= <expr> { "," <expr> }
```

---

## Llamadas Built-in

```
<builtin_call>  ::= "fmt" "." "Println" "(" [ <arg_list> ] ")"
                  | "len" "(" <expr> ")"
                  | "append" "(" <expr> "," <expr> ")"
                  | "slices" "." "Index" "(" <expr> "," <expr> ")"
                  | "strings" "." "Join" "(" <expr> "," <expr> ")"
                  | "strconv" "." "Atoi" "(" <expr> ")"
                  | "strconv" "." "ParseFloat" "(" <expr> "," <expr> ")"
                  | "reflect" "." "TypeOf" "(" <expr> ")"
```

---

## Creación de Slices y Matrices

```
<slice_expr>    ::= "[" "]" <type> "{" [ <expr_list> ] "}"

<matrix_expr>   ::= "[" "]" "[" "]" <type> "{" <row_list> "}"

<row_list>      ::= "{" [ <expr_list> ] "}" { "," "{" [ <expr_list> ] "}" }

<expr_list>     ::= <expr> { "," <expr> }
```

---

## Instanciación de Struct

```
<struct_inst>   ::= ID "{" [ <field_init_list> ] "}"

<field_init_list>
                ::= <field_init> { "," <field_init> }

<field_init>    ::= ID ":" <expr>
```

---

## Tokens Léxicos

| Token | Descripción |
|-------|-------------|
| `ID` | `[a-zA-Z_][a-zA-Z0-9_]*` (no puede ser palabra reservada) |
| `INT_LIT` | `[0-9]+` |
| `FLOAT_LIT` | `[0-9]+\.[0-9]+` |
| `STRING_LIT` | `"..."` con secuencias de escape `\n \t \r \" \\` |
| `RUNE_LIT` | `'c'` un carácter (o secuencia de escape) |

**Palabras reservadas:** `func var if else for range switch case default return break continue struct true false nil int float64 string bool rune`

**Namespaces built-in:** `fmt strconv reflect slices strings len append`

**Comentarios:** `//` (una línea), `/* */` (multilínea) — ambos ignorados.
