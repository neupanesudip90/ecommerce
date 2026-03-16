// src/server.ts

import "dotenv/config";
import app from "./app.js";
import { prisma } from "./config/db.js";

const PORT = process.env.PORT || 5000;


// START SERVER

const startServer = async (): Promise<void> => {
  try {
    
    // STEP 1 — test database connection
    
    await prisma.$connect();
    console.log("✅ Database connected successfully");

    
    // STEP 2 — start express server
    
    const server = app.listen(PORT, () => {
      console.log("─────────────────────────────────────");
      console.log(`✅ Server running on port ${PORT}`);
      console.log(`📦 Environment: ${process.env.NODE_ENV}`);
      console.log(`🔗 http://localhost:${PORT}`);
      console.log(`❤️  Health: http://localhost:${PORT}/health`);
      console.log("─────────────────────────────────────");
    });

    
    // GRACEFUL SHUTDOWN
    // when server is stopped (CTRL+C or deployment)
    // close DB connections cleanly
    // don't just kill everything abruptly WITH graceful shutdown
    // stop accepting new requests
    // finish all current requests
    // disconnect DB cleanly
    // then shutdown ✅
    
    const shutdown = async (signal: string): Promise<void> => {
      console.log(`\n⚠️  ${signal} received — shutting down gracefully`);

      // stop accepting new requests
      server.close(async () => {
        console.log("✅ HTTP server closed");

        // disconnect from database
        await prisma.$disconnect();
        console.log("✅ Database disconnected");

        console.log("👋 Goodbye!");
        process.exit(0);
      });

      // force shutdown after 10 seconds
      // if graceful shutdown takes too long
      setTimeout(() => {
        console.error("❌ Forced shutdown after timeout");
        process.exit(1);
      }, 10000);
    };

    // listen for shutdown signals
    process.on("SIGTERM", () => shutdown("SIGTERM")); // deployment stop
    process.on("SIGINT", () => shutdown("SIGINT")); // CTRL+C

    
    // UNHANDLED ERRORS
    // catches any promise rejection or exception
    // that was not caught anywhere else
    
    process.on("unhandledRejection", (reason: unknown) => {
      console.error("❌ Unhandled Rejection:", reason);
      shutdown("UNHANDLED_REJECTION");
    });

    process.on("uncaughtException", (error: Error) => {
      console.error("❌ Uncaught Exception:", error);
      shutdown("UNCAUGHT_EXCEPTION");
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    await prisma.$disconnect();
    process.exit(1);
  }
};

startServer();
