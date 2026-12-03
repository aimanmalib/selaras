// The two contract interfaces the agent touches. Shapes measured on Celo mainnet (3 Dec 2026, read-only RPC):
// register(string) has selector 0xf2c298be and the mint emits
// Registered(uint256 indexed agentId, string agentURI, address indexed owner) after the ERC-721 Transfer.
import { parseAbi } from 'viem';

export const ABI_REGISTRI = parseAbi([
  'function register(string agentURI) returns (uint256 agentId)',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'event Registered(uint256 indexed agentId, string agentURI, address indexed owner)',
]);

export const ABI_TOKEN = parseAbi([
  'event Transfer(address indexed from, address indexed to, uint256 value)',
  'function decimals() view returns (uint8)',
]);
