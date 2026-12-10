import { StrictMode } from "react"
import { BrowserRouter } from "react-router-dom"
import { createRoot } from "react-dom/client"
import { AppProvider } from "./context/AppContext"
import { resolveBasename } from "./utils/routerBase"
import App from "./App"
import "@fontsource/zcool-kuaile/400.css"
import "@fontsource-variable/noto-sans-sc/wght.css"
import "@fontsource/caveat/latin-400.css"
import "./index.css"

const basename = resolveBasename(import.meta.env.BASE_URL, window.location.pathname)

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <AppProvider>
        <App />
      </AppProvider>
    </BrowserRouter>
  </StrictMode>
)
