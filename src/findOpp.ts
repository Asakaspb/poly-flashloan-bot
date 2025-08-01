import { ITrade } from "./interfaces/trade";
import { getPriceOnUniV2 } from "./price/uniswap/v2/getPrice";
import { getPriceOnUniV3 } from "./price/uniswap/v3/getPrice";
import { findRouterFromProtocol, getBigNumber } from "./utils";
import * as log4js from "log4js";

const errReport = log4js.getLogger("error");

export const findOpp = async (trade: ITrade) => {
  let amountOut = trade.amountIn;

  // Process each protocol step sequentially (since output of one is input to next)
  for (const [i, protocol] of trade.protocols.entries()) {
    try {
      const tokenInAddress = trade.path[i].address;
      const tokenOutAddress = trade.path[i + 1].address;

      switch (protocol) {
        // uniswap v3
        case 0:
          amountOut = await getPriceOnUniV3(
            tokenInAddress,
            tokenOutAddress,
            amountOut
          );
          break;
        // uniswap v2
        default:
          amountOut = await getPriceOnUniV2(
            tokenInAddress,
            tokenOutAddress,
            amountOut,
            findRouterFromProtocol(protocol)
          );
          break;
      }
    } catch (e) {
      logError(e);
      amountOut = getBigNumber(0);
      break; // Exit early on error instead of continuing
    }
  }

  return amountOut;
};

const logError = (e: any) => {
  errReport.warn("Failed to estimate price: ", e?.reason);
};
