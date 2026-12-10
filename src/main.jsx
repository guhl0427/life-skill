import { StrictMode } from "react"
import { BrowserRouter } from "react-router-dom"
import { createRoot } from "react-dom/client"
import { AppProvider } from "./context/AppContext"
import App from "./App"
import "@fontsource/zcool-kuaile/400.css"
import "@fontsource-variable/noto-sans-sc/wght.css"
import "@fontsource/caveat/latin-400.css"
import "./index.css"

// 子路径部署时 Vite 的 BASE_URL 形如 /repo/，去掉末尾斜杠后作为路由前缀
const basename = import.meta.env.BASE_URL.replace(/\/+$/, "") || "/"

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <AppProvider>
        <App />
      </AppProvider>
    </BrowserRouter>
  </StrictMode>
)
