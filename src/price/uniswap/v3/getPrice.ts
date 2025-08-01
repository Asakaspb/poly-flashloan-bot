import { BigNumber, ethers } from "ethers";
import { abi as QuoterABI } from "@uniswap/v3-periphery/artifacts/contracts/lens/Quoter.sol/Quoter.json";
import { getBigNumber } from "../../../utils";
import { getUniswapV3PoolFee } from "./fee";
import { getProvider } from "../../../providers/ProviderManager";
import { priceCache } from "../../../utils/cache";
import { withTimeout, retryWithBackoff } from "../../../utils/async";

// https://polygonscan.com/address/0xb27308f9F90D607463bb33eA1BeBb41C27CE5AB6
const quoterAddress = "0xb27308f9F90D607463bb33eA1BeBb41C27CE5AB6";

// Lazy initialization of quoter contract
let quoterContract: ethers.Contract | null = null;
function getQuoterContract(): ethers.Contract {
  if (!quoterContract) {
    quoterContract = new ethers.Contract(
      quoterAddress,
      QuoterABI,
      getProvider()
    );
  }
  return quoterContract;
}

/**
 *
 * @param tokenIn address of token to convert from
 * @param tokenOut address of token to convert to
 * @param amountIn amount of token to convert from
 * @returns
 */
export const getPriceOnUniV3 = async (
  tokenIn: string,
  tokenOut: string,
  amountIn: BigNumber
): Promise<BigNumber> => {
  // Create cache key for price lookup
  const cacheKey = `v3_${tokenIn}_${tokenOut}_${amountIn.toString()}`;
  const cachedPrice = priceCache.get(cacheKey);
  if (cachedPrice) {
    return cachedPrice;
  }

  const fee = getUniswapV3PoolFee([tokenIn, tokenOut]);
  const quoter = getQuoterContract();

  const quotedAmountOut = await withTimeout(
    retryWithBackoff(
      () =>
        quoter.callStatic.quoteExactInputSingle(
          tokenIn,
          tokenOut,
          fee,
          amountIn.toString(),
          0
        ),
      2, // max 2 retries
      500 // 500ms base delay
    ),
    10000, // 10 second timeout
    "UniswapV3 price lookup timed out"
  );

  if (!ethers.BigNumber.isBigNumber(quotedAmountOut)) {
    return getBigNumber(0);
  }

  // Cache the result for 10 seconds
  priceCache.set(cacheKey, quotedAmountOut);
  return quotedAmountOut;
};
