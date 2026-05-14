import { router } from "../trpc";
import { warehousesRouter } from "./warehouses";
import { productsRouter } from "./products";
import { suppliersRouter } from "./suppliers";
import { stockRouter } from "./stock";
import { purchaseOrdersRouter } from "./purchaseOrders";
import { transfersRouter } from "./transfers";
import { stocktakesRouter } from "./stocktakes";
import { alertsRouter } from "./alerts";
import { analyticsRouter } from "./analytics";
import { categoriesRouter } from "./categories";
import { usersRouter } from "./users";
import { settingsRouter } from "./settings";

export const appRouter = router({
  warehouses: warehousesRouter,
  products: productsRouter,
  suppliers: suppliersRouter,
  stock: stockRouter,
  purchaseOrders: purchaseOrdersRouter,
  transfers: transfersRouter,
  stocktakes: stocktakesRouter,
  alerts: alertsRouter,
  analytics: analyticsRouter,
  categories: categoriesRouter,
  users: usersRouter,
  settings: settingsRouter,
});

export type AppRouter = typeof appRouter;
