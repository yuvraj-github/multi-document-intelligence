
import "dotenv/config";
import app from "./app";
import { prisma } from "./config/database";

const port = Number(process.env.PORT) || 5000;

const startServer = async () => {
  try {
    // Connect to MySQL
    await prisma.$connect();
    console.log("MySQL database connected successfully!");

    // Start Express server
    const server = app.listen(port, () => {
      console.log(`Server running at http://localhost:${port}`);
    });

    // Graceful shutdown
    const shutdown = async () => {
      console.log("Shutting down server...");

      server.close(async (error) => {
        if (error) {
          console.error("Error closing server:", error);
          process.exitCode = 1;
        }

        try {
          await prisma.$disconnect();
          console.log("MySQL database disconnected.");
        } catch (dbError) {
          console.error("Database disconnection failed:", dbError);
          process.exitCode = 1;
        }
      });
    };

    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);

  } catch (error) {
    console.error("Server startup failed:", error);
    await prisma.$disconnect();
    process.exitCode = 1;
  }
};

startServer();
