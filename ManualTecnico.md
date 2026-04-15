# Manual Técnico — GoScript IDE

## Información General

| Campo | Detalle |
|-------|---------|
| Curso | Organización de Lenguajes y Compiladores 1 |
| Proyecto | Proyecto 2 — Intérprete GoScript |
| Semestre | 1er Semestre 2026 |
| Carnet | 20203654 |

---

## Tecnologías Utilizadas

| Componente | Tecnología |
|-----------|-----------|
| Lexer + Parser | Jison (LALR) |
| Backend | Node.js + Express + TypeScript |
| Frontend | React + TypeScript + Vite |
| Editor | Monaco Editor (`@monaco-editor/react`) |
| HTTP Client | Axios |
| Ejecución TS | ts-node |

---

## Arquitectura del Sistema

```
Frontend (React)
      │  POST /execute { code: string }
      ▼
Backend (Express)
      │
      ├── Jison Lexer
      │     └─ Tokeniza el código fuente
      │         └─ Emite errores léxicos en yy.errors
      │
      ├── Jison Parser (LALR)
      │     └─ Construye el AST
      │         └─ Emite errores sintácticos en yy.parseError
      │
      └── Interpreter (AST Walker)
            ├── Environment (cadena de ámbitos)
            ├── TypeCoercion (tablas de coerción)
            ├── AstDot (generador Graphviz DOT)
            └─ Emite errores semánticos
```

**Respuesta JSON:**
```typescript
{
  output: string,        // Salida de fmt.Println
  errors: ErrorEntry[],  // Errores léxicos, sintácticos, semánticos
  symbolTable: Symbol[], // Variables, funciones, structs
  ast: string            // Representación DOT de Graphviz
}
```

---

## Estructura de Archivos

```
P2_COMPI1_20203654/
├── backend/
│   ├── src/
│   │   ├── grammar/
│   │   │   ├── goscript.jison     ← Gramática Jison (lexer + parser)
│   │   │   └── parser.js          ← Parser generado (no editar)
│   │   ├── ast/
│   │   │   └── nodes.ts           ← Interfaces TypeScript para nodos AST
│   │   ├── interpreter/
│   │   │   ├── environment.ts     ← Clase Environment (ámbitos)
│   │   │   ├── typeCoercion.ts    ← Tablas de coerción de tipos
│   │   │   ├── astDot.ts          ← Generador Graphviz DOT
│   │   │   └── interpreter.ts     ← Intérprete principal + execute()
│   │   └── index.ts               ← Servidor Express
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── App.tsx                ← Componente principal IDE
│   │   ├── App.css                ← Estilos dark IDE
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
├── grammar.md                     ← BNF formal del lenguaje
├── ManualTecnico.md               ← Este archivo
└── ManualUsuario.md               ← Manual de usuario
```

---

## Componentes Clave

### 1. Gramática Jison (`goscript.jison`)

La gramática tiene dos secciones:

**Sección léxica (`%lex`):** Define los tokens con expresiones regulares:
- Literales: `INT_LIT`, `FLOAT_LIT`, `STRING_LIT`, `RUNE_LIT`
- Palabras clave: `func`, `var`, `if`, `for`, `switch`, `return`, `break`, `continue`, `struct`
- Operadores y puntuación
- Caracteres desconocidos: reportados en `yy.errors` sin detener el análisis

**Sección gramatical:** Define la gramática LALR con precedencia de operadores:

```
%right    ASSIGN PLUS_ASSIGN MINUS_ASSIGN
%left     OR
%left     AND
%left     EQ NEQ
%left     LT LTE GT GTE
%left     PLUS MINUS
%left     TIMES DIV MOD
%right    NOT UMINUS
%left     LBRACKET DOT
```

**Conflicto range iterable:** Se usa la regla `range_iterable` (sin `struct_inst`) para evitar la ambigüedad entre `ID { ...}` como struct instantiation vs inicio de bloque.

### 2. AST Nodes (`nodes.ts`)

Define interfaces TypeScript para todos los nodos del AST. Los nodos más importantes:

| Nodo | Descripción |
|------|-------------|
| `ProgramNode` | Raíz del AST, contiene `FuncDeclNode[]` y `StructDeclNode[]` |
| `FuncDeclNode` | Declaración de función con params, returnType y body |
| `BlockNode` | Bloque de sentencias `{ ... }` |
| `VarDeclNode` | Declaración `var id Type [= expr]` |
| `ShortDeclNode` | Declaración corta `id := expr` |
| `ForStmtNode` | Tres formas: `condition`, `classic`, `range` |
| `BinaryExprNode` | Expresión binaria con operador y dos operandos |

**Nota:** `MatrixAccessNode` usa `colExpr: ExprNode` en vez de `col` para evitar conflicto con `Position.col: number`.

### 3. Environment (`environment.ts`)

Implementa la cadena de ámbitos (scope chain):

```typescript
class Environment {
  get(name)     // Busca en ámbito actual y padres
  getOwn(name)  // Solo busca en ámbito actual (detección de duplicados)
  set(name, v)  // Actualiza en el ámbito donde fue declarada
  define(name, v) // Declara en ámbito actual
  child(scope)  // Crea ámbito hijo
}
```

**Paso por referencia/valor:** Slices y structs se pasan por referencia (mismo objeto `GoValue`). Primitivos se copian con `{ ...arg }`.

### 4. Coerción de Tipos (`typeCoercion.ts`)

Implementa las tablas de coerción del lenguaje GoScript:

| Operación | Tipos | Resultado |
|-----------|-------|-----------|
| `+` | `string` + cualquiera | `string` (concatenación) |
| `+` | `int` + `float64` | `float64` |
| `+` | `int` + `rune` | `int` |
| `*` | `int` * `string` | `string` (repetición) |
| `/` | `int` / `int` | `int` (truncado) |
| `%` | solo `int` % `int` | `int` |

### 5. Intérprete (`interpreter.ts`)

Walker del AST con dos fases:
1. **Fase 1:** Registra todos los structs y funciones en el ámbito global
2. **Fase 2:** Ejecuta `func main()`

**Señales de control de flujo:**
```typescript
class ReturnSignal { constructor(public value: GoValue | null) {} }
class BreakSignal {}
class ContinueSignal {}
```

Estas señales se propagan hacia arriba en el árbol de llamadas y son capturadas por los manejadores adecuados (`execFor`, `execSwitch`, `executeFunc`).

**Validaciones semánticas implementadas:**
- Variables no declaradas
- Variables duplicadas en el mismo ámbito
- Incompatibilidad de tipos en asignaciones
- `break`/`continue` fuera de ciclos
- `return` con tipo incorrecto
- `&&`, `||`, `!` con operandos no-bool
- Índice de slice de tipo incorrecto
- Acceso fuera de rango en slices/matrices
- Función no declarada
- Argumentos incorrectos en llamadas

### 6. Generador AST DOT (`astDot.ts`)

Genera una representación en formato Graphviz DOT del AST:
- Nodos declaraciones: shape `rectangle`
- Nodos expresiones: shape `ellipse`
- Nodos de control de flujo: shape `diamond`

El DOT puede copiarse y renderizarse en [Graphviz Online](https://dreampuf.github.io/GraphvizOnline/).

---

## Cómo Ejecutar

### Prerrequisitos
- Node.js v20+ (o v22+): `nvm use 22`
- npm

### Backend
```bash
cd backend
npm install
npm run build:grammar   # Genera parser.js desde goscript.jison
npx ts-node src/index.ts
# Servidor en http://localhost:3001
```

### Frontend
```bash
cd frontend
npm install
npm run dev
# App en http://localhost:5173
```

### API

**`POST /execute`**
```json
// Request
{ "code": "func main() { fmt.Println(\"Hola!\") }" }

// Response
{
  "output": "Hola!\n",
  "errors": [],
  "symbolTable": [{"id":"main","symbolType":"Función",...}],
  "ast": "digraph AST { ... }"
}
```

---

## Tipos de Errores

| Tipo | Descripción | Color en UI |
|------|-------------|-------------|
| `Lexico` | Carácter no reconocido por el lenguaje | Rojo |
| `Sintáctico` | Error de estructura gramatical | Amarillo |
| `Semántico` | Error de tipos, declaraciones, scoping | Naranja |
