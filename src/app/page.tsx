"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
	usePrivy,
	useWallets,
	useLoginWithEmail,
	useSendTransaction,
	useCreateWallet,
} from "@privy-io/react-auth";

// API Configuration
const API_BASE_URL =
	process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3000";

interface WalletStatus {
	exists: boolean;
	wallet?: {
		smartAccount: string;
		agentAddress: string;
		status: "ACTIVE" | "REVOKED" | "PENDING";
		createdAt: string;
	};
}

interface DelegationScope {
	contracts: string[];
	functions: string[];
	spendingCapPerTx: string;
	maxTotalSpending: string;
	validUntil: string;
}

export default function CalendarHookWallet() {
	const [loading, setLoading] = useState(false);
	const [message, setMessage] = useState("");
	const [currentStep, setCurrentStep] = useState<
		"login" | "connect" | "enable" | "dashboard"
	>("login");

	// Privy hooks
	const { user, logout, authenticated, ready, exportWallet, connectWallet } =
		usePrivy();
	const { wallets } = useWallets();
	const { sendCode, loginWithCode } = useLoginWithEmail();
	const { sendTransaction } = useSendTransaction();
	const { createWallet } = useCreateWallet();

	// Email login state
	const [email, setEmail] = useState("");
	const [code, setCode] = useState("");
	const [codeSent, setCodeSent] = useState(false);

	// User data
	const [userId, setUserId] = useState("");
	const [walletStatus, setWalletStatus] = useState<WalletStatus | null>(null);
	const [userStatus, setUserStatus] = useState<{
		connected: boolean;
		hasCalendar: boolean;
		hasWallet: boolean;
		calendarEvents?: number;
		walletChains?: number;
	} | null>(null);
	const [walletList, setWalletList] = useState<any[]>([]);
	const [fundingModal, setFundingModal] = useState<{
		show: boolean;
		chainId?: number;
		data?: any;
	}>({ show: false });

	// AI Delegation form
	const [contracts, setContracts] = useState(
		"0x1234567890123456789012345678901234567890"
	);
	const [functions, setFunctions] = useState("0x12345678");
	const [spendingCapPerTx, setSpendingCapPerTx] = useState("1.0");
	const [maxTotalSpending, setMaxTotalSpending] = useState("5.0");

	// Transaction form
	const [txTo, setTxTo] = useState(
		"0x1234567890123456789012345678901234567890"
	);
	const [txValue, setTxValue] = useState("0.1");
	const [txData, setTxData] = useState("0x12345678" + "0".repeat(56));

	const createEmbeddedWallet = useCallback(async () => {
		if (!authenticated) {
			setErrorMessage("User not authenticated");
			return;
		}

		setLoadingMessage("Creating embedded wallet...");

		try {
			await createWallet();
			setSuccessMessage("Embedded wallet created successfully!");
			// The wallet will be available in the wallets array after creation
		} catch (err) {
			setErrorMessage("Failed to create embedded wallet");
			console.error("Wallet creation error:", err);
		}
	}, [authenticated, createWallet]);

	// Reset loading state on component mount to prevent stuck loading
	useEffect(() => {
		setLoading(false);
	}, []);

	// Safety mechanism: reset loading state if it's been true for too long
	useEffect(() => {
		if (loading) {
			const timeout = setTimeout(() => {
				console.warn(
					"Loading state has been true for 30 seconds, resetting..."
				);
				setLoading(false);
			}, 30000); // 30 seconds timeout

			return () => clearTimeout(timeout);
		}
	}, [loading]);

	// Update user state when authenticated
	useEffect(() => {
		if (authenticated && user) {
			setUserId(user.id);
			checkUserStatus();
			// Clear loading state and message when user is authenticated
			setLoading(false);
			setMessage("");
		} else {
			setCurrentStep("login");
			setUserId("");
			setWalletStatus(null);
			setUserStatus(null);
		}
	}, [authenticated, user]);

	// Check user status on page load if already authenticated
	useEffect(() => {
		if (authenticated && user && ready) {
			// Add a small delay to ensure Privy is fully ready
			const timer = setTimeout(() => {
				checkUserStatus();
			}, 1000);
			return () => clearTimeout(timer);
		}
	}, [ready]);

	// Fallback: Try to fetch wallets directly if we're stuck on enable step
	useEffect(() => {
		if (authenticated && user && ready && currentStep === "enable") {
			console.log(
				"User is on enable step, trying to fetch wallets directly..."
			);
			const timer = setTimeout(() => {
				fetchWalletList();
			}, 2000);
			return () => clearTimeout(timer);
		}
	}, [currentStep, authenticated, user, ready]);

	// Wait for embedded wallet to be available after login
	useEffect(() => {
		if (authenticated && user) {
			console.log("User authenticated:", user);
			console.log("Wallets available:", wallets);
			console.log("Wallets length:", wallets?.length || 0);

			if (wallets) {
				const embeddedWallet = wallets?.find(
					(wallet) =>
						wallet.walletClientType === "privy" ||
						wallet.walletClientType === "embedded" ||
						wallet.walletClientType?.includes("privy")
				);

				if (embeddedWallet) {
					console.log("✅ Embedded wallet found:", embeddedWallet);
					console.log("Wallet address:", embeddedWallet.address);
					console.log(
						"Wallet client type:",
						embeddedWallet.walletClientType
					);
				} else {
					console.log("❌ No embedded wallet found");
					console.log(
						"Available wallets:",
						wallets.map((w) => ({
							address: w.address,
							walletClientType: w.walletClientType,
						}))
					);

					// If no embedded wallet found after 3 seconds, try to create one
					const timer = setTimeout(() => {
						if (
							!wallets.find((w) => w.walletClientType === "privy")
						) {
							console.log(
								"Attempting to create embedded wallet..."
							);
							createEmbeddedWallet();
						}
					}, 3000);

					return () => clearTimeout(timer);
				}
			} else {
				console.log("Wallets not loaded yet");
			}
		}
	}, [authenticated, user, wallets, createEmbeddedWallet]);

	const setLoadingMessage = (msg: string) => {
		setLoading(true);
		setMessage(msg);
	};

	const setSuccessMessage = (msg: string) => {
		setLoading(false);
		setMessage(`✅ ${msg}`);
	};

	const setErrorMessage = (msg: string) => {
		setLoading(false);
		setMessage(`❌ ${msg}`);
	};

	// Privy email authentication functions
	const handleSendCode = async () => {
		if (!email) {
			setErrorMessage("Please enter an email address");
			return;
		}

		setLoadingMessage("Sending verification code...");
		try {
			await sendCode({ email });
			setCodeSent(true);
			setSuccessMessage("Verification code sent to your email!");
		} catch (err) {
			setErrorMessage(
				"Failed to send verification code. Please try again."
			);
			console.error(err);
		}
	};

	const handleLogin = async () => {
		if (!code) {
			setErrorMessage("Please enter the verification code");
			return;
		}

		setLoadingMessage("Logging in...");
		try {
			await loginWithCode({ code });
			// Success is handled by useEffect when user state changes
		} catch (err) {
			setErrorMessage("Invalid verification code. Please try again.");
			console.error(err);
		}
	};

	const handleLogout = async () => {
		try {
			await logout();
			setCodeSent(false);
			setCode("");
			setEmail("");
			setMessage("");
			setLoading(false);
		} catch (err) {
			console.error("Logout error:", err);
		}
	};

	const enableSmartWallet = async () => {
		if (!user?.email?.address) {
			setErrorMessage("User not authenticated");
			return;
		}

		// Get the user's Privy wallet address
		const embeddedWallet = wallets?.find(
			(wallet) => wallet.walletClientType === "privy"
		);

		if (!embeddedWallet) {
			setErrorMessage(
				"No Privy wallet found. Please refresh the page and try again."
			);
			return;
		}

		setLoadingMessage("Setting up smart wallets...");

		try {
			const response = await fetch(`${API_BASE_URL}/api/wallet/onboard`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					email: user.email.address,
					privyWalletAddress: embeddedWallet.address,
				}),
			});

			const result = await response.json();

			if (result.success) {
				setSuccessMessage(
					`Smart wallets created successfully! You now have wallets on ${
						result.data?.walletChains || "multiple"
					} chains.`
				);
				setCurrentStep("dashboard");
				await fetchWalletList();
			} else {
				setErrorMessage(
					result.error || "Failed to enable smart wallet"
				);
			}
		} catch (err) {
			setErrorMessage("Network error enabling smart wallet");
			console.error(err);
		}
	};

	// Check user status to determine which step to show
	const checkUserStatus = async () => {
		if (!user?.email?.address) {
			console.log("No user email available");
			return;
		}

		console.log("Checking user status for:", user.email.address);
		setLoadingMessage("Checking your account status...");

		try {
			const response = await fetch(
				`${API_BASE_URL}/api/auth/status?email=${user.email.address}`
			);

			if (!response.ok) {
				throw new Error(`HTTP error! status: ${response.status}`);
			}

			const result = await response.json();
			console.log("User status response:", result);

			if (result.success && result.data) {
				setUserStatus(result.data);

				if (!result.data.connected) {
					console.log(
						"User not connected to calendar, showing connect step"
					);
					setCurrentStep("connect");
				} else if (!result.data.hasWallet) {
					console.log(
						"User connected but no wallet, showing enable step"
					);
					setCurrentStep("enable");
				} else {
					console.log("User has wallet, showing dashboard");
					setCurrentStep("dashboard");
					// Fetch wallet list immediately and also check if we already have wallets
					fetchWalletList();
				}
			} else {
				console.log("Invalid response format:", result);
				// If status check fails, try to fetch wallets directly to see if they exist
				console.log(
					"Status check failed, trying to fetch wallets directly..."
				);
				fetchWalletList();
				setCurrentStep("dashboard");
			}
		} catch (err) {
			console.error("Failed to check user status:", err);
			setErrorMessage(
				"Failed to check account status. Please try again."
			);
			setCurrentStep("connect");
		}
	};

	const connectGoogleCalendar = async () => {
		setLoadingMessage("Redirecting to Google Calendar...");
		// Redirect to Google OAuth
		window.location.href = `${API_BASE_URL}/api/auth/google`;
	};

	const fetchWalletList = async () => {
		if (!user?.email?.address) {
			console.log("No user email available for wallet fetch");
			return;
		}

		console.log("Fetching wallet list for:", user.email.address);
		setLoadingMessage("Loading your smart wallets...");

		try {
			const response = await fetch(
				`${API_BASE_URL}/api/wallet/list?email=${user.email.address}`
			);

			if (!response.ok) {
				throw new Error(`HTTP error! status: ${response.status}`);
			}

			const result = await response.json();
			console.log("Wallet list response:", result);

			if (result.success && result.data) {
				const wallets = result.data.wallets || [];
				console.log("Setting wallet list:", wallets);
				setWalletList(wallets);

				if (wallets.length > 0) {
					setSuccessMessage(`Found ${wallets.length} smart wallets!`);
					// If we found wallets and we're not on dashboard, go to dashboard
					if (currentStep !== "dashboard") {
						console.log("Wallets found, redirecting to dashboard");
						setCurrentStep("dashboard");
					}
				} else {
					console.log("No wallets found, staying on current step");
				}
			} else {
				console.log("Invalid wallet list response:", result);
				setErrorMessage("Failed to load wallet data");
			}
		} catch (err) {
			console.error("Failed to fetch wallet list:", err);
			setErrorMessage(
				"Failed to load your smart wallets. Please try again."
			);
		}
	};

	const showFundingInfo = async (chainId: number) => {
		if (!user?.email?.address) return;

		try {
			const response = await fetch(
				`${API_BASE_URL}/api/wallet/funding-info/${chainId}?email=${user.email.address}`
			);
			const result = await response.json();

			if (result.success) {
				setFundingModal({ show: true, chainId, data: result.data });
			}
		} catch (err) {
			console.error("Failed to fetch funding info:", err);
		}
	};

	const copyAddress = (address: string) => {
		navigator.clipboard.writeText(address);
		setSuccessMessage("Address copied to clipboard!");
	};

	const refreshBalance = async (chainId: number) => {
		setLoadingMessage("Refreshing balance...");
		await fetchWalletList();
		setSuccessMessage("Balance refreshed!");
	};

	const createAIWallet = async () => {
		if (!userId) {
			setErrorMessage("User not authenticated");
			return;
		}

		setLoadingMessage("Creating AI delegated wallet...");

		const delegationScope = {
			contracts: contracts.split("\n").filter(Boolean),
			functions: functions.split("\n").filter(Boolean),
			spendingCapPerTx: (parseFloat(spendingCapPerTx) * 1e18).toString(),
			maxTotalSpending: (parseFloat(maxTotalSpending) * 1e18).toString(),
			validUntil: new Date(
				Date.now() + 24 * 60 * 60 * 1000
			).toISOString(),
		};

		try {
			const response = await fetch(
				`${API_BASE_URL}/api/wallet/create-ai-delegate`,
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ userId, delegationScope }),
				}
			);

			const result = await response.json();

			if (result.success) {
				setSuccessMessage(
					`AI delegated wallet created! Address: ${result.data.aiWallet}`
				);
				await fetchWalletStatus();
				setCurrentStep("dashboard");
			} else {
				setErrorMessage(result.message || "Failed to create AI wallet");
			}
		} catch (err) {
			setErrorMessage("Network error creating AI wallet");
		}
	};

	const executeAITransaction = async () => {
		if (!userId) {
			setErrorMessage("User not connected");
			return;
		}

		setLoadingMessage("Executing transaction...");

		const transactions = [
			{
				to: txTo,
				value: (parseFloat(txValue) * 1e18).toString(),
				data: txData,
			},
		];

		try {
			const response = await fetch(`${API_BASE_URL}/api/wallet/execute`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ userId, transactions }),
			});

			const result = await response.json();

			if (result.success) {
				setSuccessMessage(
					`Transaction executed! Hash: ${result.transactionHash}`
				);
			} else {
				setErrorMessage(
					result.error || "Failed to execute transaction"
				);
			}
		} catch (err) {
			setErrorMessage("Network error executing transaction");
		}
	};

	const revokeAIWallet = async () => {
		if (!userId) {
			setErrorMessage("User not connected");
			return;
		}

		setLoadingMessage("Revoking AI wallet...");

		try {
			const response = await fetch(`${API_BASE_URL}/api/wallet/revoke`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ userId }),
			});

			const result = await response.json();

			if (result.success) {
				setSuccessMessage("AI wallet revoked successfully!");
				await fetchWalletStatus();
			} else {
				setErrorMessage(result.error || "Failed to revoke AI wallet");
			}
		} catch (err) {
			setErrorMessage("Network error revoking AI wallet");
		}
	};

	const fetchWalletStatus = async () => {
		if (!userId) return;
		try {
			const response = await fetch(
				`${API_BASE_URL}/api/wallet/status?userId=${userId}`
			);
			const result = await response.json();
			if (result.exists) {
				setWalletStatus(result);
			} else {
				setWalletStatus({ exists: false });
			}
		} catch (err) {
			console.error("Failed to fetch wallet status:", err);
		}
	};

	const formatAddress = (address: string) => {
		return `${address.slice(0, 6)}...${address.slice(-4)}`;
	};

	const embeddedWallet = wallets?.find(
		(wallet) => wallet.walletClientType === "privy"
	);

	const canExportEmbeddedWallet =
		Boolean(embeddedWallet) && Boolean(ready && authenticated);

	// Step components
	const LoginStep = useCallback(
		() => (
			<div className="flex items-center justify-center min-h-[calc(100vh-2rem)] sm:min-h-[calc(100vh-4rem)]">
				<div className="w-full max-w-md mx-auto">
					<div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 sm:p-8">
						<div className="text-center mb-6 sm:mb-8">
							<div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6">
								<span className="text-2xl">🔐</span>
							</div>
							<h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2 sm:mb-3">
								Welcome to CalendeFi
							</h2>
							<p className="text-gray-600 text-base sm:text-lg">
								Sign in with your email to get started with
								AI-powered calendar finance
							</p>
						</div>

						{!codeSent ? (
							<div className="space-y-4 sm:space-y-6">
								<div className="relative">
									<label
										htmlFor="email"
										className="block text-sm font-semibold text-gray-800 mb-2 sm:mb-3"
									>
										Email Address
									</label>
									<div className="relative">
										<input
											id="email"
											key="email-input"
											type="email"
											value={email}
											onChange={(e) =>
												setEmail(e.target.value)
											}
											className="w-full px-3 py-3 text-gray-900 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 placeholder:text-gray-400 text-base"
											placeholder="Enter your email address"
											disabled={loading}
											autoComplete="email"
											autoFocus
										/>
										{email && (
											<div className="absolute right-3 top-1/2 transform -translate-y-1/2">
												<div className="w-5 h-5 sm:w-6 sm:h-6 bg-green-100 rounded-full flex items-center justify-center">
													<span className="text-green-600 text-xs sm:text-sm">
														✓
													</span>
												</div>
											</div>
										)}
									</div>
									{email &&
										email.includes("@") &&
										email.includes(".") && (
											<p className="mt-2 text-xs sm:text-sm text-green-600 font-medium flex items-center">
												<span className="mr-1">✓</span>
												Valid email format
											</p>
										)}
									{email &&
										(!email.includes("@") ||
											!email.includes(".")) && (
											<p className="mt-2 text-xs sm:text-sm text-red-500 font-medium flex items-center">
												<span className="mr-1">⚠</span>
												Please enter a valid email
												address
											</p>
										)}
								</div>

								<button
									onClick={handleSendCode}
									disabled={
										loading ||
										!email ||
										!email.includes("@") ||
										!email.includes(".")
									}
									className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-4 rounded-md transition-colors duration-200 disabled:bg-gray-400 disabled:cursor-not-allowed text-base"
								>
									{loading ? (
										<div className="flex items-center justify-center">
											<div className="animate-spin rounded-full h-4 w-4 sm:h-5 sm:w-5 border-2 border-white border-t-transparent mr-2"></div>
											<span className="text-sm sm:text-base">
												Sending Code...
											</span>
										</div>
									) : (
										"Send Verification Code"
									)}
								</button>
							</div>
						) : (
							<div className="space-y-4 sm:space-y-6">
								<div className="relative">
									<label
										htmlFor="code"
										className="block text-sm font-semibold text-gray-800 mb-2 sm:mb-3"
									>
										Verification Code
									</label>
									<div className="relative">
										<input
											id="code"
											key="code-input"
											type="text"
											value={code}
											onChange={(e) =>
												setCode(e.target.value)
											}
											className="w-full px-3 py-3 bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 placeholder:text-gray-400 text-center text-lg tracking-[0.3em] font-mono text-gray-900"
											placeholder="000000"
											disabled={loading}
											autoComplete="one-time-code"
											autoFocus
											maxLength={6}
										/>
										{code && (
											<div className="absolute right-3 top-1/2 transform -translate-y-1/2">
												<div className="w-5 h-5 sm:w-6 sm:h-6 bg-blue-100 rounded-full flex items-center justify-center">
													<span className="text-blue-600 text-xs sm:text-sm">
														{code.length}
													</span>
												</div>
											</div>
										)}
									</div>
									<p className="mt-2 text-xs sm:text-sm text-gray-600">
										Enter the 6-digit code sent to your
										email
									</p>
								</div>

								<button
									onClick={handleLogin}
									disabled={
										loading || !code || code.length !== 6
									}
									className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-4 rounded-md transition-colors duration-200 disabled:bg-gray-400 disabled:cursor-not-allowed text-base"
								>
									{loading ? (
										<div className="flex items-center justify-center">
											<div className="animate-spin rounded-full h-4 w-4 sm:h-5 sm:w-5 border-2 border-white border-t-transparent mr-2"></div>
											<span className="text-sm sm:text-base">
												Verifying...
											</span>
										</div>
									) : (
										"Verify & Sign In"
									)}
								</button>

								<button
									onClick={() => {
										setCodeSent(false);
										setCode("");
										setMessage("");
									}}
									className="w-full text-gray-600 hover:text-gray-800 font-medium py-2 sm:py-3 px-4 rounded-lg transition-all duration-200 hover:bg-gray-50 text-sm sm:text-base"
								>
									← Use a different email
								</button>
							</div>
						)}
					</div>
				</div>
			</div>
		),
		[codeSent, email, code, loading, handleSendCode, handleLogin]
	);

	const ConnectStep = useCallback(
		() => (
			<div className="flex items-center justify-center min-h-[calc(100vh-2rem)] sm:min-h-[calc(100vh-4rem)]">
				<div className="w-full max-w-md mx-auto">
					<div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 sm:p-8">
						<div className="text-center mb-6 sm:mb-8">
							<div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6">
								<span className="text-2xl">📅</span>
							</div>
							<h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2 sm:mb-3">
								Connect Google Calendar
							</h2>
							<p className="text-gray-600 text-base sm:text-lg">
								Connect your Google Calendar to enable
								AI-powered scheduled transactions
							</p>
						</div>

						<div className="space-y-6">
							<div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
								<div className="flex items-center">
									<div className="flex-shrink-0">
										<div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center">
											<span className="text-white text-lg">
												👤
											</span>
										</div>
									</div>
									<div className="ml-3">
										<p className="text-sm font-medium text-gray-800">
											Logged in as: {user?.email?.address}
										</p>
										<p className="text-sm text-gray-600">
											Ready to connect calendar
										</p>
									</div>
								</div>
							</div>

							<button
								onClick={connectGoogleCalendar}
								disabled={loading}
								className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-3 px-4 rounded-md transition-colors duration-200 disabled:bg-gray-400 disabled:cursor-not-allowed text-base"
							>
								{loading ? (
									<div className="flex items-center justify-center">
										<div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
										Connecting...
									</div>
								) : (
									"🔗 Connect with Google Calendar"
								)}
							</button>

							<button
								onClick={handleLogout}
								className="w-full text-gray-600 hover:text-gray-800 font-medium py-2 px-4 rounded-md transition-colors duration-200 hover:bg-gray-50 text-base"
							>
								Sign Out
							</button>
						</div>
					</div>
				</div>
			</div>
		),
		[user, loading, connectGoogleCalendar, handleLogout]
	);

	const EnableStep = useCallback(
		() => (
			<div className="w-full max-w-4xl mx-auto">
				<div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 sm:p-8">
					<div className="text-center mb-6 sm:mb-8">
						<div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6">
							<span className="text-2xl">💳</span>
						</div>
						<h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2 sm:mb-3">
							Enable Smart Wallets
						</h2>
						<p className="text-gray-600 text-base sm:text-lg">
							Calendar connected! Now create your smart wallets
							for multi-chain DeFi transactions
						</p>
					</div>

					<div className="space-y-6">
						<div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
							<div className="flex items-center">
								<div className="flex-shrink-0">
									<div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center">
										<span className="text-white text-lg">
											✅
										</span>
									</div>
								</div>
								<div className="ml-3">
									<p className="text-sm font-medium text-gray-800">
										Google Calendar Connected
									</p>
									<p className="text-sm text-gray-600">
										{userStatus?.calendarEvents || 0} events
										found
									</p>
								</div>
							</div>
						</div>

						{embeddedWallet && (
							<div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
								<div className="flex items-center">
									<div className="flex-shrink-0">
										<div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center">
											<span className="text-white text-lg">
												🔐
											</span>
										</div>
									</div>
									<div className="ml-3">
										<p className="text-sm font-medium text-gray-800">
											Privy Wallet Ready
										</p>
										<p className="text-sm text-gray-600 font-mono">
											{formatAddress(
												embeddedWallet.address
											)}
										</p>
									</div>
								</div>
							</div>
						)}

						<div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
							<h3 className="text-lg font-medium text-gray-800 mb-3">
								What you'll get:
							</h3>
							<ul className="space-y-2 text-sm text-gray-600">
								<li className="flex items-center">
									<span className="mr-2">🔗</span>
									Smart wallets on multiple chains (Sepolia,
									Flow, Rootstock)
								</li>
								<li className="flex items-center">
									<span className="mr-2">🤖</span>
									AI-powered transaction scheduling
								</li>
								<li className="flex items-center">
									<span className="mr-2">📅</span>
									Calendar-based DeFi automation
								</li>
							</ul>
						</div>

						<button
							onClick={enableSmartWallet}
							disabled={loading}
							className="w-full bg-purple-600 hover:bg-purple-700 text-white font-medium py-3 px-4 rounded-md transition-colors duration-200 disabled:bg-gray-400 disabled:cursor-not-allowed text-base"
						>
							{loading ? (
								<div className="flex items-center justify-center">
									<div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
									Setting up...
								</div>
							) : (
								"💳 Enable Smart Wallets"
							)}
						</button>

						<button
							onClick={fetchWalletList}
							className="w-full bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-4 rounded-md transition-colors duration-200 text-base mt-3"
						>
							🔄 Check Existing Wallets
						</button>

						<button
							onClick={handleLogout}
							className="w-full text-gray-600 hover:text-gray-800 font-medium py-2 px-4 rounded-md transition-colors duration-200 hover:bg-gray-50 text-base"
						>
							Sign Out
						</button>
					</div>
				</div>
			</div>
		),
		[userStatus, embeddedWallet, loading, enableSmartWallet, handleLogout]
	);

	const FundingModal = useCallback(() => {
		if (!fundingModal.show || !fundingModal.data) return null;

		const { data } = fundingModal;

		return (
			<div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
				<div className="bg-white rounded-lg shadow-lg p-6 sm:p-8 max-w-md w-full border border-gray-200">
					<div className="text-center mb-6">
						<div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
							<span className="text-xl">💰</span>
						</div>
						<h3 className="text-lg font-bold text-gray-900 mb-2">
							Fund {data.chainName} Wallet
						</h3>
					</div>

					<div className="space-y-4">
						<div>
							<p className="text-sm font-semibold text-gray-700 mb-2">
								Send {data.nativeToken} to:
							</p>
							<div className="bg-gray-50 border border-gray-200 rounded-md p-3 flex items-center justify-between">
								<code className="text-sm font-mono text-gray-800 flex-1 mr-2 break-all">
									{data.fundingAddress}
								</code>
								<button
									onClick={() =>
										copyAddress(data.fundingAddress)
									}
									className="bg-blue-500 hover:bg-blue-600 text-white p-2 rounded-md transition-colors duration-200 flex-shrink-0"
								>
									📋
								</button>
							</div>
						</div>

						<div className="grid grid-cols-2 gap-4 text-sm">
							<div>
								<p className="font-medium text-gray-700">
									Current Balance:
								</p>
								<p className="text-gray-600">
									{data.currentBalance} {data.nativeToken}
								</p>
							</div>
							<div>
								<p className="font-medium text-gray-700">
									Recommended:
								</p>
								<p className="text-gray-600">
									{data.recommendedAmount} {data.nativeToken}
								</p>
							</div>
						</div>

						{data.instructions && (
							<div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
								<p className="text-sm text-blue-800">
									{data.instructions}
								</p>
							</div>
						)}

						<div className="flex gap-3">
							<a
								href={data.explorerUrl}
								target="_blank"
								rel="noopener noreferrer"
								className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium py-2 px-4 rounded-md transition-colors duration-200 text-center text-sm"
							>
								🔍 View Wallet
							</a>
							<button
								onClick={() =>
									refreshBalance(fundingModal.chainId!)
								}
								className="flex-1 bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-4 rounded-md transition-colors duration-200 text-sm"
							>
								🔄 Refresh
							</button>
						</div>

						<button
							onClick={() => setFundingModal({ show: false })}
							className="w-full bg-gray-500 hover:bg-gray-600 text-white font-medium py-2 px-4 rounded-md transition-colors duration-200 text-sm"
						>
							Close
						</button>
					</div>
				</div>
			</div>
		);
	}, [fundingModal, copyAddress, refreshBalance]);

	const OnboardStep = useCallback(
		() => (
			<div className="w-full max-w-4xl mx-auto">
				<div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl overflow-hidden p-6 sm:p-8 lg:p-10 border border-white/20 animate-in slide-in-from-bottom-5 duration-700">
					<div className="text-center mb-6 sm:mb-8">
						<div className="w-20 h-20 sm:w-24 sm:h-24 bg-gradient-to-br from-emerald-100 via-green-100 to-teal-100 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6 shadow-lg animate-bounce">
							<span className="text-3xl sm:text-4xl">🚀</span>
						</div>
						<h2 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 bg-clip-text text-transparent mb-2 sm:mb-3">
							Setup Your Smart Wallet
						</h2>
						<p className="text-gray-600 text-base sm:text-lg font-medium">
							We'll create a Safe smart account with AI agent
							capabilities for seamless DeFi interactions
						</p>
					</div>

					<div className="space-y-6">
						<div className="bg-gradient-to-r from-blue-50 to-cyan-50 border border-blue-200/50 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-300">
							<div className="flex items-center">
								<div className="flex-shrink-0">
									<div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-full flex items-center justify-center shadow-lg">
										<span className="text-white text-xl">
											👤
										</span>
									</div>
								</div>
								<div className="ml-4">
									<p className="text-sm font-semibold text-blue-800">
										Logged in as: {user?.email?.address}
									</p>
									<p className="text-sm text-blue-600 font-mono">
										User ID: {userId}
									</p>
								</div>
							</div>
						</div>

						{embeddedWallet && (
							<div className="bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200/50 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-500 animate-in slide-in-from-left-3">
								<div className="flex items-center">
									<div className="flex-shrink-0">
										<div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-green-500 rounded-full flex items-center justify-center shadow-lg animate-pulse">
											<span className="text-white text-xl">
												✅
											</span>
										</div>
									</div>
									<div className="ml-4">
										<p className="text-sm font-semibold text-emerald-800">
											Privy Wallet Ready
										</p>
										<p className="text-sm text-emerald-600 font-mono">
											Address:{" "}
											{formatAddress(
												embeddedWallet.address
											)}
										</p>
									</div>
								</div>
							</div>
						)}

						{walletStatus?.exists && (
							<div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
								<div className="flex items-center">
									<div className="flex-shrink-0">
										<span className="text-purple-500 text-xl">
											🏦
										</span>
									</div>
									<div className="ml-3">
										<p className="text-sm font-medium text-purple-800">
											Smart Wallet Active
										</p>
										<p className="text-sm text-purple-600">
											Safe:{" "}
											{formatAddress(
												walletStatus.wallet
													?.smartAccount || ""
											)}
										</p>
										<p className="text-sm text-purple-600">
											Agent:{" "}
											{formatAddress(
												walletStatus.wallet
													?.agentAddress || ""
											)}
										</p>
									</div>
								</div>
							</div>
						)}

						<div className="grid grid-cols-1 md:grid-cols-2 gap-3">
							<button
								onClick={() => exportWallet()}
								disabled={!canExportEmbeddedWallet}
								className="w-full bg-white border text-gray-800 hover:bg-gray-50 font-medium py-2 px-4 rounded-md transition duration-200 disabled:opacity-50"
							>
								Export Embedded Wallet
							</button>
							<button
								onClick={() => connectWallet()}
								disabled={!ready}
								className="w-full bg-white border text-gray-800 hover:bg-gray-50 font-medium py-2 px-4 rounded-md transition duration-200 disabled:opacity-50"
							>
								Connect External Wallet
							</button>
						</div>

						<button
							onClick={enableSmartWallet}
							disabled={loading}
							className="w-full bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 hover:from-emerald-700 hover:via-green-700 hover:to-teal-700 text-white font-semibold py-4 px-6 rounded-2xl transition-all duration-300 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed transform hover:scale-[1.02] active:scale-[0.98] shadow-xl hover:shadow-2xl animate-pulse hover:animate-none"
						>
							{loading ? (
								<div className="flex items-center justify-center">
									<div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent mr-2"></div>
									Setting up...
								</div>
							) : (
								"Enable Smart Wallet"
							)}
						</button>

						{!embeddedWallet && (
							<div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
								<div className="flex">
									<span className="text-yellow-500 text-sm">
										⚠️
									</span>
									<div className="ml-2 flex-1">
										<p className="text-sm font-medium text-yellow-800">
											Wallet Not Ready
										</p>
										<p className="text-sm text-yellow-600 mb-3">
											The embedded wallet is still being
											created. Please wait a moment and
											try again, or create it manually.
										</p>
										<button
											onClick={createEmbeddedWallet}
											disabled={loading}
											className="bg-yellow-600 hover:bg-yellow-700 text-white font-medium py-2 px-4 rounded-md transition duration-200 disabled:bg-yellow-400 disabled:cursor-not-allowed text-sm"
										>
											{loading
												? "Creating..."
												: "Create Wallet Manually"}
										</button>
									</div>
								</div>
							</div>
						)}

						<button
							onClick={handleLogout}
							className="w-full text-gray-600 hover:text-gray-800 font-medium py-2 px-4 rounded-lg transition duration-200"
						>
							Sign Out
						</button>
					</div>
				</div>
			</div>
		),
		[
			user,
			userId,
			embeddedWallet,
			walletStatus,
			loading,
			canExportEmbeddedWallet,
			exportWallet,
			connectWallet,
			enableSmartWallet,
			createEmbeddedWallet,
			handleLogout,
		]
	);

	const DelegateStep = useCallback(
		() => (
			<div className="w-full max-w-6xl mx-auto">
				<div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl overflow-hidden p-6 sm:p-8 lg:p-10 border border-white/20 animate-in slide-in-from-top-5 duration-700">
					<div className="text-center mb-6 sm:mb-8">
						<div className="w-20 h-20 sm:w-24 sm:h-24 bg-gradient-to-br from-purple-100 via-violet-100 to-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6 shadow-lg animate-pulse">
							<span className="text-3xl sm:text-4xl animate-bounce">
								🤖
							</span>
						</div>
						<h2 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-purple-600 via-violet-600 to-indigo-600 bg-clip-text text-transparent mb-2 sm:mb-3">
							Create AI Agent
						</h2>
						<p className="text-gray-600 text-base sm:text-lg font-medium">
							Give your AI agent permission to act on your behalf
							with secure delegation
						</p>
					</div>

					{walletStatus?.wallet && (
						<div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
							<h3 className="font-medium text-blue-800 mb-2">
								Your Smart Wallet
							</h3>
							<div className="text-sm text-blue-600 space-y-1">
								<p>
									Safe Address:{" "}
									{formatAddress(
										walletStatus.wallet.smartAccount
									)}
								</p>
								<p>
									Agent Address:{" "}
									{formatAddress(
										walletStatus.wallet.agentAddress
									)}
								</p>
								<p>
									Status:{" "}
									<span
										className={`font-medium ${
											walletStatus.wallet.status ===
											"ACTIVE"
												? "text-green-600"
												: "text-red-600"
										}`}
									>
										{walletStatus.wallet.status}
									</span>
								</p>
							</div>
						</div>
					)}

					<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
						<div className="space-y-4">
							<div>
								<label className="block text-sm font-medium text-gray-700 mb-2">
									Allowed Contracts
								</label>
								<textarea
									value={contracts}
									onChange={(e) =>
										setContracts(e.target.value)
									}
									className="w-full p-4 border-2 border-gray-200/50 rounded-2xl focus:ring-4 focus:ring-purple-100 focus:border-purple-400 transition-all duration-300 bg-white/90 backdrop-blur-sm hover:bg-white shadow-sm hover:shadow-md resize-none"
									rows={3}
									placeholder="0x1234567890123456789012345678901234567890"
								/>
								<p className="text-xs text-gray-500 mt-1">
									Contract addresses the AI can interact with
								</p>
							</div>

							<div>
								<label className="block text-sm font-medium text-gray-700 mb-2">
									Allowed Functions
								</label>
								<textarea
									value={functions}
									onChange={(e) =>
										setFunctions(e.target.value)
									}
									className="w-full p-4 border-2 border-gray-200/50 rounded-2xl focus:ring-4 focus:ring-purple-100 focus:border-purple-400 transition-all duration-300 bg-white/90 backdrop-blur-sm hover:bg-white shadow-sm hover:shadow-md resize-none"
									rows={3}
									placeholder="0x12345678"
								/>
								<p className="text-xs text-gray-500 mt-1">
									Function selectors the AI can call
								</p>
							</div>
						</div>

						<div className="space-y-4">
							<div>
								<label className="block text-sm font-medium text-gray-700 mb-2">
									Max Per Transaction (ETH)
								</label>
								<input
									type="number"
									value={spendingCapPerTx}
									onChange={(e) =>
										setSpendingCapPerTx(e.target.value)
									}
									className="w-full p-4 border-2 border-gray-200/50 rounded-2xl focus:ring-4 focus:ring-purple-100 focus:border-purple-400 transition-all duration-300 bg-white/90 backdrop-blur-sm hover:bg-white shadow-sm hover:shadow-md"
									placeholder="1.0"
									step="0.1"
								/>
							</div>

							<div>
								<label className="block text-sm font-medium text-gray-700 mb-2">
									Max Total Spending (ETH)
								</label>
								<input
									type="number"
									value={maxTotalSpending}
									onChange={(e) =>
										setMaxTotalSpending(e.target.value)
									}
									className="w-full p-4 border-2 border-gray-200/50 rounded-2xl focus:ring-4 focus:ring-purple-100 focus:border-purple-400 transition-all duration-300 bg-white/90 backdrop-blur-sm hover:bg-white shadow-sm hover:shadow-md"
									placeholder="5.0"
									step="0.1"
								/>
							</div>

							<div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
								<div className="flex">
									<span className="text-yellow-500 text-sm">
										⚠️
									</span>
									<div className="ml-2">
										<p className="text-sm font-medium text-yellow-800">
											Important
										</p>
										<p className="text-sm text-yellow-600">
											This creates a separate AI wallet
											with limited permissions. Delegation
											expires in 24 hours.
										</p>
									</div>
								</div>
							</div>
						</div>
					</div>

					<div className="mt-8 flex gap-4">
						<button
							onClick={createAIWallet}
							disabled={loading}
							className="flex-1 bg-gradient-to-r from-purple-600 via-violet-600 to-indigo-600 hover:from-purple-700 hover:via-violet-700 hover:to-indigo-700 text-white font-semibold py-4 px-6 rounded-2xl transition-all duration-300 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed transform hover:scale-[1.02] active:scale-[0.98] shadow-xl hover:shadow-2xl animate-pulse hover:animate-none"
						>
							{loading ? (
								<div className="flex items-center justify-center">
									<div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent mr-2"></div>
									Creating...
								</div>
							) : (
								"Create AI Agent"
							)}
						</button>

						<button
							onClick={() => setCurrentStep("dashboard")}
							className="px-6 py-3 text-gray-600 hover:text-gray-800 font-medium rounded-lg transition duration-200"
						>
							Skip for now
						</button>
					</div>
				</div>
			</div>
		),
		[
			walletStatus,
			contracts,
			functions,
			spendingCapPerTx,
			maxTotalSpending,
			loading,
			createAIWallet,
			setCurrentStep,
		]
	);

	const DashboardStep = useCallback(
		() => (
			<div className="w-full max-w-7xl mx-auto">
				<div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 sm:mb-8 gap-4">
					<div>
						<h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
							CalendeFi Dashboard
						</h1>
						<p className="text-gray-600 text-sm sm:text-base mt-2">
							Manage your multi-chain smart wallets and DeFi
							automation
						</p>
					</div>
					<div className="flex gap-2">
						<button
							onClick={fetchWalletList}
							className="px-4 py-2 text-blue-600 hover:text-blue-800 font-medium rounded-md transition-colors duration-200 hover:bg-blue-50 border border-blue-200 text-sm"
						>
							🔄 Refresh
						</button>
						<button
							onClick={handleLogout}
							className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium rounded-md transition-colors duration-200 hover:bg-gray-50 border border-gray-200 text-sm"
						>
							Sign Out
						</button>
					</div>
				</div>

				{/* Wallet Summary */}
				{walletList.length > 0 && (
					<div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 sm:p-8 mb-8">
						<h2 className="text-xl font-bold text-gray-900 mb-6">
							📊 Wallet Summary
						</h2>
						<div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
							<div className="text-center">
								<div className="text-2xl font-bold text-blue-600">
									{walletList.length}
								</div>
								<div className="text-sm text-gray-600">
									Total Wallets
								</div>
							</div>
							<div className="text-center">
								<div className="text-2xl font-bold text-green-600">
									{
										walletList.filter(
											(w) => !w.needsFunding
										).length
									}
								</div>
								<div className="text-sm text-gray-600">
									Funded Wallets
								</div>
							</div>
							<div className="text-center">
								<div className="text-2xl font-bold text-orange-600">
									{
										walletList.filter((w) => w.needsFunding)
											.length
									}
								</div>
								<div className="text-sm text-gray-600">
									Need Funding
								</div>
							</div>
						</div>
					</div>
				)}

				{/* EOA Export Section */}
				{embeddedWallet && (
					<div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 sm:p-8 mb-8">
						<h2 className="text-xl font-bold text-gray-900 mb-6">
							🔑 Your Main Wallet (EOA)
						</h2>
						<div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
							<div className="flex items-center justify-between">
								<div>
									<p className="text-sm font-medium text-gray-800 mb-1">
										Privy Embedded Wallet
									</p>
									<p className="text-sm text-gray-600 font-mono">
										{formatAddress(embeddedWallet.address)}
									</p>
									<p className="text-xs text-gray-500 mt-1">
										This is your main wallet created from
										your email
									</p>
								</div>
								<div className="flex gap-2">
									<button
										onClick={() =>
											copyAddress(embeddedWallet.address)
										}
										className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-2 rounded-lg transition-colors duration-200 text-sm"
									>
										📋 Copy
									</button>
									<button
										onClick={() => exportWallet()}
										disabled={!canExportEmbeddedWallet}
										className="bg-green-500 hover:bg-green-600 text-white px-3 py-2 rounded-lg transition-colors duration-200 text-sm disabled:bg-gray-400 disabled:cursor-not-allowed"
									>
										💾 Export
									</button>
								</div>
							</div>
						</div>
					</div>
				)}

				{/* Individual Smart Wallets */}
				<div className="space-y-4">
					<h2 className="text-xl font-bold text-gray-900 mb-6">
						🔗 Your Smart Wallets
					</h2>

					{walletList.length === 0 ? (
						<div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
							<div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
								<span className="text-2xl">💳</span>
							</div>
							<h3 className="text-lg font-medium text-gray-800 mb-2">
								No Wallets Found
							</h3>
							<p className="text-gray-600 mb-4">
								Your smart wallets are being set up. Please
								refresh the page in a moment.
							</p>
							<button
								onClick={fetchWalletList}
								className="bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-4 rounded-md transition-colors duration-200"
							>
								🔄 Refresh
							</button>
						</div>
					) : (
						<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
							{walletList.map((wallet, index) => (
								<div
									key={wallet.chainId || index}
									className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 transition-colors duration-200 hover:shadow-md"
								>
									<div className="text-center mb-4">
										<div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
											<span className="text-xl">
												{wallet.chainName === "Sepolia"
													? "🔗"
													: wallet.chainName ===
													  "Flow"
													? "🌊"
													: "⚡"}
											</span>
										</div>
										<h3 className="text-lg font-medium text-gray-800 mb-2">
											{wallet.chainName}
										</h3>
										<p className="text-sm text-gray-600">
											Smart Account
										</p>
									</div>

									<div className="space-y-3">
										<div className="bg-gray-50 rounded-lg p-3">
											<div className="flex items-center justify-between">
												<code className="text-xs font-mono text-gray-800 flex-1 break-all">
													{formatAddress(
														wallet.smartAccount
													)}
												</code>
												<button
													onClick={() =>
														copyAddress(
															wallet.smartAccount
														)
													}
													className="bg-blue-500 hover:bg-blue-600 text-white p-2 rounded-lg transition-colors duration-200 ml-2 flex-shrink-0"
												>
													📋
												</button>
											</div>
										</div>

										<div className="flex gap-2">
											<a
												href={wallet.explorerUrl}
												target="_blank"
												rel="noopener noreferrer"
												className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-2 px-3 rounded-lg transition-colors duration-200 text-center text-sm"
											>
												🔍 Explorer
											</a>
											<button
												onClick={() =>
													showFundingInfo(
														wallet.chainId
													)
												}
												className="flex-1 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-medium py-2 px-3 rounded-lg transition-all duration-200 text-sm"
											>
												💰 Fund
											</button>
										</div>
									</div>
								</div>
							))}
						</div>
					)}
				</div>
			</div>
		),
		[
			walletList,
			loading,
			fetchWalletList,
			showFundingInfo,
			copyAddress,
			handleLogout,
		]
	);

	return (
		<div className="min-h-screen bg-gray-50 py-4 sm:py-8 px-4 sm:px-6 lg:px-8">
			{/* Status Message */}
			{message && (
				<div className="fixed top-4 right-4 max-w-sm bg-white border border-gray-200 rounded-lg shadow-lg p-4 z-50">
					<div className="flex items-center">
						{loading && (
							<div className="animate-spin inline-block w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full mr-3"></div>
						)}
						<span className="text-sm font-medium text-gray-800">
							{message}
						</span>
					</div>
				</div>
			)}

			{/* Main Content */}
			<div className="container mx-auto max-w-7xl">
				{currentStep === "login" && <LoginStep />}
				{currentStep === "connect" && <ConnectStep />}
				{currentStep === "enable" && <EnableStep />}
				{currentStep === "dashboard" && <DashboardStep />}
			</div>

			{/* Funding Modal */}
			<FundingModal />
		</div>
	);
}
