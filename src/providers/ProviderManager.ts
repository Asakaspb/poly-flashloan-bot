import { config as dotEnvConfig } from "dotenv";
import { ethers } from "ethers";

dotEnvConfig();

/**
 * Singleton provider manager to optimize RPC connections and reduce overhead
 */
class ProviderManager {
  private static instance: ProviderManager;
  private provider: ethers.providers.JsonRpcProvider;
  private signer: ethers.Wallet | null = null;

  private constructor() {
    if (!process.env.ALCHEMY_POLYGON_RPC_URL) {
      throw new Error("ALCHEMY_POLYGON_RPC_URL is not defined");
    }

    // Create a single provider instance with connection pooling
    this.provider = new ethers.providers.JsonRpcProvider({
      url: process.env.ALCHEMY_POLYGON_RPC_URL,
      timeout: 10000, // 10 second timeout
    });

    // Configure connection pooling for better performance
    this.provider.pollingInterval = 4000; // Match our interval config
  }

  public static getInstance(): ProviderManager {
    if (!ProviderManager.instance) {
      ProviderManager.instance = new ProviderManager();
    }
    return ProviderManager.instance;
  }

  public getProvider(): ethers.providers.JsonRpcProvider {
    return this.provider;
  }

  public getSigner(): ethers.Wallet {
    if (!this.signer) {
      if (!process.env.PRIVATE_KEY) {
        throw new Error("PRIVATE_KEY is not defined");
      }
      this.signer = new ethers.Wallet(process.env.PRIVATE_KEY, this.provider);
    }
    return this.signer;
  }

  // Cache for gas price to reduce redundant calls
  private gasPrice: ethers.BigNumber | null = null;
  private gasPriceTimestamp: number = 0;
  private readonly GAS_PRICE_CACHE_TTL = 30000; // 30 seconds

  public async getGasPrice(): Promise<ethers.BigNumber> {
    const now = Date.now();
    if (
      this.gasPrice &&
      now - this.gasPriceTimestamp < this.GAS_PRICE_CACHE_TTL
    ) {
      return this.gasPrice;
    }

    this.gasPrice = await this.provider.getGasPrice();
    this.gasPriceTimestamp = now;
    return this.gasPrice;
  }
}

export const providerManager = ProviderManager.getInstance();
export const getProvider = () => providerManager.getProvider();
export const getSigner = () => providerManager.getSigner();
export const getCachedGasPrice = () => providerManager.getGasPrice();
