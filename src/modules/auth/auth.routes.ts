import { Router } from "express";

import * as authController from "./auth.controller";

export const authRouter = Router();

// Public routes
authRouter.post("/login", authController.login);
authRouter.post("/signup", authController.signup);
authRouter.post("/logout", authController.logout);
