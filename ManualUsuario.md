# Manual de Usuario — GoScript IDE

## ¿Qué es GoScript IDE?

GoScript IDE es un entorno de desarrollo web para el lenguaje GoScript (inspirado en Go). Permite escribir, ejecutar y analizar programas directamente en el navegador.

---

## Iniciar el Sistema

### 1. Iniciar el Backend
```bash
# En la carpeta backend/
npm run build:grammar
npx ts-node src/index.ts
```
El servidor arranca en `http://localhost:3001`.

### 2. Iniciar el Frontend
```bash
# En la carpeta frontend/
npm run dev
```
Abrir `http://localhost:5173` en el navegador.

---

## Interfaz

```
┌─────────────────────────────────────────────────────────┐
│  GoScript IDE    + Nuevo  Abrir .gst  Guardar  ▶ Ejecutar│  ← Barra superior
├─────────────────────────────────────────────────────────┤
│  📄 main.gst  ×                                          │  ← Pestañas
├─────────────────────────────────────────────────────────┤
│                                                          │
│   func main() {                                          │
│     fmt.Println("Hola, GoScript!")                       │  ← Editor
│   }                                                      │
│                                                          │
│  Línea 3                                                 │
├─────────────────────────────────────────────────────────┤
│  Consola  Errores [2]  Tabla de Símbolos  AST            │  ← Paneles
│                                                          │
│   Hola, GoScript!                                        │
└─────────────────────────────────────────────────────────┘
```

---

## Funciones Principales

### Escribir código
Escribe tu programa en el editor central. El editor resalta la sintaxis de Go.

### Ejecutar un programa
Haz clic en **▶ Ejecutar**. Los resultados aparecen en los paneles inferiores.

### Gestión de archivos

| Botón | Acción |
|-------|--------|
| **+ Nuevo** | Crea una nueva pestaña vacía |
| **Abrir .gst** | Abre un archivo `.gst` desde el sistema |
| **Guardar** | Descarga el archivo actual como `.gst` |
| **×** en la pestaña | Cierra esa pestaña |

> **Nota:** Solo se permiten archivos con extensión `.gst`.

---

## Paneles de Resultados

### Consola
Muestra la salida de las instrucciones `fmt.Println(...)` del programa.

Ejemplo:
```
Hola, GoScript!
42
true
```

### Errores
Tabla con todos los errores encontrados durante la ejecución:

| # | Descripción | Línea | Columna | Tipo |
|---|-------------|-------|---------|------|
| 1 | Variable 'x' no declarada | 5 | 3 | Semántico |

Los errores se colorean por tipo:
- 🔴 **Léxico** — carácter inválido (ej: `#`, `@`)
- 🟡 **Sintáctico** — error de estructura (ej: falta `}`)
- 🟠 **Semántico** — error de lógica (ej: tipos incompatibles)

### Tabla de Símbolos
Muestra todas las variables, funciones y structs declarados:

| ID | Tipo Símbolo | Tipo Dato | Ámbito | Línea | Columna |
|----|--------------|-----------|--------|-------|---------|
| main | Función | void | Global | 1 | 0 |
| x | Variable | int | main | 3 | 2 |

### AST (Árbol Sintáctico Abstracto)
Muestra el AST en formato Graphviz DOT. Para ver el árbol visualmente:
1. Haz clic en **Copiar DOT**
2. Pega el texto en [Graphviz Online](https://dreampuf.github.io/GraphvizOnline/)

---

## Sintaxis GoScript

### Función principal
Todo programa debe tener una función `main`:
```go
func main() {
  fmt.Println("Hola mundo")
}
```

### Variables
```go
var x int              // declaración sin valor (valor por defecto: 0)
var y float64 = 3.14   // declaración con valor
z := "GoScript"        // declaración corta
```

### Tipos de datos
| Tipo | Ejemplo |
|------|---------|
| `int` | `42` |
| `float64` | `3.14` |
| `string` | `"hola"` |
| `bool` | `true`, `false` |
| `rune` | `'A'` |

### Operadores aritméticos
```go
a + b   // suma (también concatena strings)
a - b   // resta
a * b   // multiplicación (int * string = repetición)
a / b   // división (int/int = entero truncado)
a % b   // módulo (solo int % int)
```

### Operadores de comparación y lógicos
```go
a == b    a != b    a < b    a <= b    a > b    a >= b
a && b    a || b    !a
```

### Condicional If
```go
if condicion {
  // ...
} else if otraCondicion {
  // ...
} else {
  // ...
}
```

### Ciclo For (tres formas)
```go
// Forma 1: condición
for x > 0 {
  x--
}

// Forma 2: clásica
for i := 0; i < 10; i++ {
  fmt.Println(i)
}

// Forma 3: range
for i, v := range miSlice {
  fmt.Println(i, v)
}
```

### Switch
```go
switch variable {
case 1:
  fmt.Println("uno")
case 2:
  fmt.Println("dos")
default:
  fmt.Println("otro")
}
```
> Cada `case` tiene `break` implícito (no hay fallthrough).

### Funciones
```go
func suma(a int, b int) int {
  return a + b
}
```

### Structs
```go
struct Persona {
  nombre string
  edad   int
}

func main() {
  p := Persona{nombre: "Ana", edad: 25}
  fmt.Println(p.nombre)
  p.edad = 26
}
```

### Slices
```go
nums := []int{1, 2, 3, 4, 5}
fmt.Println(nums[0])        // acceso
nums[0] = 10                // asignación
nums = append(nums, 6)      // agregar elemento
fmt.Println(len(nums))      // longitud
```

### Matrices
```go
m := [][]int{{1,2,3},{4,5,6}}
fmt.Println(m[0][1])        // acceso (fila 0, columna 1)
m[1][2] = 99               // asignación
```

### Funciones Built-in

| Función | Descripción | Ejemplo |
|---------|-------------|---------|
| `fmt.Println(...)` | Imprime en consola | `fmt.Println("hola", 42)` |
| `len(s)` | Longitud del slice | `len([]int{1,2,3})` → `3` |
| `append(s, v)` | Agrega elemento al slice | `append(nums, 10)` |
| `slices.Index(s, v)` | Índice de un valor (o -1) | `slices.Index(nums, 5)` |
| `strings.Join(s, sep)` | Une strings | `strings.Join(words, ", ")` |
| `strconv.Atoi(s)` | String a int | `strconv.Atoi("42")` |
| `strconv.ParseFloat(s, bits)` | String a float64 | `strconv.ParseFloat("3.14", 64)` |
| `reflect.TypeOf(v)` | Tipo de un valor | `reflect.TypeOf(42)` |

---

## Ejemplo Completo

```go
struct Estudiante {
  nombre string
  nota   float64
}

func aprobado(e Estudiante) bool {
  return e.nota >= 60.0
}

func main() {
  estudiantes := []Estudiante{
    {nombre: "Ana", nota: 85.5},
    {nombre: "Luis", nota: 45.0},
    {nombre: "María", nota: 70.0},
  }

  for i, est := range estudiantes {
    fmt.Println(est.nombre)
    if aprobado(est) {
      fmt.Println("APROBADO")
    } else {
      fmt.Println("REPROBADO")
    }
  }
}
```

---

## Mensajes de Error Comunes

| Error | Causa | Solución |
|-------|-------|---------|
| `Variable 'x' no declarada` | Usar variable sin declararla | Agregar `var x tipo` o `x := valor` |
| `break fuera de un ciclo o switch` | `break` en lugar incorrecto | Mover el `break` dentro de un `for` o `switch` |
| `División entre cero` | Dividir por 0 | Verificar el divisor antes de dividir |
| `Índice N fuera de rango` | Acceder a posición inexistente | Verificar que el índice sea menor que `len(slice)` |
| `Return de tipo 'X' no coincide con 'Y'` | Tipo de retorno incorrecto | Ajustar el valor de retorno al tipo declarado |
| `El caracter "X" no pertenece al lenguaje` | Carácter inválido en el código | Eliminar el carácter `X` del código |
