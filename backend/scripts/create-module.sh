#!/bin/bash
# save this as: scripts/create-module.sh

# ─────────────────────────────────────────
# USAGE:
# bash scripts/create-module.sh <module-name>
# example: bash scripts/create-module.sh product
# example: bash scripts/create-module.sh order
# ─────────────────────────────────────────

# check module name is provided
if [ -z "$1" ]; then
  echo "❌ Error: Module name is required"
  echo "Usage: bash scripts/create-module.sh <module-name>"
  exit 1
fi

MODULE=$1
MODULE_DIR="src/modules/$MODULE"

# check module already exists
if [ -d "$MODULE_DIR" ]; then
  echo "❌ Error: Module '$MODULE' already exists at $MODULE_DIR"
  exit 1
fi

# create module directory
mkdir -p "$MODULE_DIR"

# ─────────────────────────────────────────
# CREATE schema.ts
# ─────────────────────────────────────────
cat > "$MODULE_DIR/$MODULE.schema.ts" << EOF
import { z } from "zod";


EOF

# ─────────────────────────────────────────
# CREATE service.ts
# ─────────────────────────────────────────
cat > "$MODULE_DIR/$MODULE.service.ts" << EOF
import { prisma } from "../../config/db.js";
import { NotFoundError } from "../../utils/apiError.js";


EOF

# ─────────────────────────────────────────
# CREATE controller.ts
# ─────────────────────────────────────────
cat > "$MODULE_DIR/$MODULE.controller.ts" << EOF
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess, sendCreated, sendNoContent } from "../../utils/apiResponse.js";
import * as ${MODULE}Service from "./$MODULE.service.js";

EOF

# ─────────────────────────────────────────
# CREATE routes.ts
# ─────────────────────────────────────────
cat > "$MODULE_DIR/$MODULE.routes.ts" << EOF
import { Router } from "express";
import * as ${MODULE}Controller from "./$MODULE.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeAdmin } from "../../middlewares/role.middleware.js";

const router = Router();


export default router;
EOF

# ─────────────────────────────────────────
# SUCCESS MESSAGE
# ─────────────────────────────────────────
echo ""
echo "✅ Module '$MODULE' created successfully!"
echo ""
echo "📁 $MODULE_DIR/"
echo "   ├── $MODULE.schema.ts"
echo "   ├── $MODULE.service.ts"
echo "   ├── $MODULE.controller.ts"
echo "   └── $MODULE.routes.ts"
echo ""
echo "👉 Next: Register the route in src/routes/app.ts"
echo "   import ${MODULE}Routes from '../modules/$MODULE/$MODULE.routes.js'"
echo "   router.use('/${MODULE}s', ${MODULE}Routes)"
echo ""