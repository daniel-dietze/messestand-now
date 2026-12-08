// Deklarative WebMCP-Attribute für Formulare (Chrome-Origin-Trial). React reicht sie unverändert ans DOM.
import "react"

declare module "react" {
  interface FormHTMLAttributes<T> {
    toolname?: string
    tooldescription?: string
    toolautosubmit?: "" | "true" | "false"
  }
  interface InputHTMLAttributes<T> {
    toolparamdescription?: string
  }
}
