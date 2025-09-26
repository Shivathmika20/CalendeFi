"use client";

import { PrivyProvider } from "@privy-io/react-auth";

export default function Providers({ children }: { children: React.ReactNode }) {
	return (
		<PrivyProvider
			appId="cmfft10xi00mdky0bcl09o3ip"
			clientId="client-WY6QhGuKJ8ceQR2hJ46tvnsDGQGc5mSHDpr5S65Ywr5b7"
			config={{
				loginMethods: ["email"],
				appearance: {
					theme: "light",
					accentColor: "#3B82F6",
				},
				embeddedWallets: {
					createOnLogin: "all-users",
					ethereum: {
						createOnLogin: "all-users",
					},
				},
			}}
		>
			{children}
		</PrivyProvider>
	);
}