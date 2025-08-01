import { BigNumber, ethers } from "ethers";
import * as UniswapV2Router from "../../../abis/IUniswapV2Router02.json";
import { getBigNumber } from "../../../utils";
import { getProvider } from "../../../providers/ProviderManager";
import { priceCache } from "../../../utils/cache";
import { withTimeout, retryWithBackoff } from "../../../utils/async";

/**
 *
 * @param tokenIn address of token to convert from
 * @param tokenOut address of token to convert to
 * @param amountIn amount of token to convert from
 * @param routerAddress router address
 * @returns
 */
export const getPriceOnUniV2 = async (
  tokenIn: string,
  tokenOut: string,
  amountIn: BigNumber,
  routerAddress: string
): Promise<BigNumber> => {
  // Create cache key for price lookup
  const cacheKey = `v2_${tokenIn}_${tokenOut}_${amountIn.toString()}_${routerAddress}`;
  const cachedPrice = priceCache.get(cacheKey);
  if (cachedPrice) {
    return cachedPrice;
  }

  const provider = getProvider();
  const V2Router = new ethers.Contract(
    routerAddress,
    UniswapV2Router.abi,
    provider
  );

  const amountsOut = await withTimeout(
    retryWithBackoff(
      () => V2Router.getAmountsOut(amountIn, [tokenIn, tokenOut]),
      2, // max 2 retries
      500 // 500ms base delay
    ),
    10000, // 10 second timeout
    "UniswapV2 price lookup timed out"
  );

  if (!amountsOut || !Array.isArray(amountsOut) || amountsOut.length !== 2) {
    return getBigNumber(0);
  }

  const result = amountsOut[1] as BigNumber;
  // Cache the result for 10 seconds
  priceCache.set(cacheKey, result);
  return result;
};
