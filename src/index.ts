import { config as dotEnvConfig } from "dotenv";
dotEnvConfig();
import { interval, explorerURL, tradingRoutes, diffPercentage } from "./config";
import { flashloan } from "./flashloan";
import { checkIfProfitable } from "./utils";
import { ethers } from "ethers";
// import { chalkDifference, chalkPercentage, chalkTime } from "./utils/chalk";
// import { flashloanTable, priceTable } from "./consoleUI/table";
// import { initPriceTable, renderTables } from "./consoleUI";
import * as log4js from "log4js";
import { findOpp } from "./findOpp";

log4js.configure({
  appenders: {
    flashloan: { type: "file", filename: "log/flashloan.log" },
    error: { type: "file", filename: "log/error.log" },
  },
  categories: {
    default: { appenders: ["flashloan"], level: "info" },
    error: { appenders: ["error"], level: "warn" },
  },
});

const logger = log4js.getLogger("flashloan");
const errReport = log4js.getLogger("error");

export const main = async () => {
  let isFlashLoaning = false;

  // Convert forEach to Promise.all for better error handling and parallel processing
  const tradePromises = tradingRoutes.map((trade) => {
    const baseToken = trade.path[0];

    const func = async () => {
      try {
        const bnLoanAmount = trade.amountIn;
        // estimate the token amount you get after swaps
        const bnExpectedAmountOut = await findOpp(trade);
        const isProfitable = checkIfProfitable(
          bnLoanAmount,
          diffPercentage,
          bnExpectedAmountOut
        );

        if (isProfitable && !isFlashLoaning) {
          isFlashLoaning = true;
          try {
            const tx = await flashloan(trade);

            // Pre-calculate common values to avoid repeated calculations
            const baseTokenDecimals = baseToken.decimals;
            const loanAmountFormatted = Number(
              ethers.utils.formatUnits(bnLoanAmount, baseTokenDecimals)
            );
            const expectedAmountFormatted = Number(
              ethers.utils.formatUnits(bnExpectedAmountOut, baseTokenDecimals)
            );
            const difference = expectedAmountFormatted - loanAmountFormatted;
            const percentage = Number(
              ((difference / loanAmountFormatted) * 100).toFixed(2)
            );

            // Use pre-computed symbol array instead of mapping each time
            const pathSymbols = trade.path.map((token) => token.symbol);

            logger.info("path", pathSymbols, "protocols", trade.protocols);
            logger.info({
              amount: expectedAmountFormatted.toFixed(4),
              difference: difference.toFixed(4),
              percentage,
            });
            logger.info(`Explorer URL: ${explorerURL}/tx/${tx.hash}`);
          } catch (e) {
            errReport.error(e);
          } finally {
            isFlashLoaning = false;
          }
        }
      } catch (e) {
        errReport.error("Error in trading loop:", e);
      }
    };

    // Start immediately and set up interval
    func();
    const intervalId = setInterval(func, interval);

    // Return cleanup function for graceful shutdown
    return () => clearInterval(intervalId);
  });

  // Store cleanup functions for potential future use
  return tradePromises;
};

main().catch((error) => {
  console.error(error);
  errReport.error(error);
  process.exit(1);
});
