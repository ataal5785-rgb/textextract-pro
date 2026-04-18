import { Toaster } from "@/components/ui/sonner";
import { createRootRoute, createRoute } from "@tanstack/react-router";
import { Outlet } from "@tanstack/react-router";
import { Layout } from "./components/Layout";
import ExtractPage from "./pages/ExtractPage";
import ImageEditorPage from "./pages/ImageEditorPage";
import SessionsPage from "./pages/SessionsPage";
import UploadPage from "./pages/UploadPage";

function RootComponent() {
  return (
    <Layout>
      <Outlet />
      <Toaster richColors position="bottom-right" />
    </Layout>
  );
}

const rootRoute = createRootRoute({
  component: RootComponent,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: UploadPage,
});

const extractRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/extract",
  component: ExtractPage,
});

const imageEditorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/image-editor",
  component: ImageEditorPage,
});

const sessionsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/sessions",
  component: SessionsPage,
});

export const routeTree = rootRoute.addChildren([
  indexRoute,
  extractRoute,
  imageEditorRoute,
  sessionsRoute,
]);
