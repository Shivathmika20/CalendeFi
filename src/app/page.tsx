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
		"login" | "onboard" | "delegate" | "dashboard"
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
			setCurrentStep("onboard");
			fetchWalletStatus();
			// Clear loading state and message when user is authenticated
			setLoading(false);
			setMessage("");
		} else {
			setCurrentStep("login");
			setUserId("");
			setWalletStatus(null);
		}
	}, [authenticated, user]);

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
		if (!userId) {
			setErrorMessage("User not authenticated");
			return;
		}

		const userEmail = user?.email?.address || email;
		if (!userEmail) {
			setErrorMessage("No email found for user");
			return;
		}

		// Get the user's Privy wallet address
		const embeddedWallet = wallets?.find(
			(wallet) => wallet.walletClientType === "privy"
		);

		if (!embeddedWallet) {
			setErrorMessage(
				"No Privy wallet found. The embedded wallet should be created automatically. Please refresh the page and try again."
			);
			return;
		}

		setLoadingMessage("Setting up smart wallet...");

		console.log("userId", userId);
		console.log("embeddedWallet", embeddedWallet);

		try {
			const response = await fetch(`${API_BASE_URL}/api/wallet/onboard`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					userId,
					privyWalletAddress: embeddedWallet.address,
					privyWalletId: embeddedWallet.address, // Using address as ID for now
					email: userEmail,
				}),
			});

			const result = await response.json();

			if (result.success) {
				setSuccessMessage(
					`Smart wallet enabled! Safe Address: ${result.wallet.smartAccount}`
				);
				await fetchWalletStatus();
				setCurrentStep("delegate");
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

	const connectCalendar = async () => {
		setLoadingMessage("Connecting calendar...");
		// Simulate calendar connection
		setTimeout(() => {
			setSuccessMessage("Calendar connected successfully!");
		}, 1500);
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
					<div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl overflow-hidden p-6 sm:p-8 lg:p-10 border border-white/20 animate-in zoom-in-95 duration-500">
						<div className="text-center mb-6 sm:mb-8">
							<div className="w-20 h-20 sm:w-24 sm:h-24 bg-gradient-to-br from-violet-100 via-blue-100 to-cyan-100 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6 shadow-lg animate-pulse">
								<span className="text-3xl sm:text-4xl animate-bounce">
									🔐
								</span>
							</div>
							<h2 className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-600 bg-clip-text text-transparent mb-2 sm:mb-3">
								Welcome to CalendeFi
							</h2>
							<p className="text-gray-600 text-base sm:text-lg font-medium">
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
											className="w-full px-4 sm:px-5 py-4 sm:py-5 text-gray-900 bg-white/90 backdrop-blur-sm border-2 border-gray-200/50 rounded-2xl focus:outline-none focus:ring-4 focus:ring-violet-100 focus:border-violet-400 placeholder:text-gray-400 transition-all duration-300 hover:border-gray-300 hover:bg-white text-base sm:text-lg shadow-sm hover:shadow-md"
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
									className="w-full bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-600 hover:from-violet-700 hover:via-blue-700 hover:to-cyan-700 text-white font-semibold py-4 sm:py-5 px-4 sm:px-6 rounded-2xl transition-all duration-300 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed transform hover:scale-[1.02] active:scale-[0.98] shadow-xl hover:shadow-2xl disabled:shadow-none text-sm sm:text-base animate-pulse hover:animate-none"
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
											className="w-full px-4 sm:px-5 py-4 sm:py-5 bg-white/90 backdrop-blur-sm border-2 border-gray-200/50 rounded-2xl focus:outline-none focus:ring-4 focus:ring-violet-100 focus:border-violet-400 placeholder:text-gray-400 transition-all duration-300 hover:border-gray-300 hover:bg-white text-center text-lg sm:text-xl tracking-[0.3em] sm:tracking-[0.5em] font-mono text-gray-900 shadow-sm hover:shadow-md"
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
									className="w-full bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 hover:from-emerald-700 hover:via-green-700 hover:to-teal-700 text-white font-semibold py-4 sm:py-5 px-4 sm:px-6 rounded-2xl transition-all duration-300 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed transform hover:scale-[1.02] active:scale-[0.98] shadow-xl hover:shadow-2xl disabled:shadow-none text-sm sm:text-base animate-pulse hover:animate-none"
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
				<div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 sm:mb-8 gap-4 animate-in slide-in-from-top-3 duration-500">
					<div>
						<h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-600 bg-clip-text text-transparent">
							CalendeFi Dashboard
						</h1>
						<p className="text-gray-600 text-sm sm:text-base lg:text-lg font-medium mt-2">
							Manage your AI-powered calendar and DeFi wallet
						</p>
					</div>
					<button
						onClick={handleLogout}
						className="px-6 py-3 text-gray-600 hover:text-gray-800 font-semibold rounded-2xl transition-all duration-300 hover:bg-white/80 backdrop-blur-sm border border-gray-200/50 shadow-sm hover:shadow-md text-sm sm:text-base"
					>
						Sign Out
					</button>
				</div>

				<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8">
					{/* Wallet Status */}
					<div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl p-6 border border-white/20 hover:shadow-2xl transition-all duration-700 animate-in slide-in-from-left-3">
						<h3 className="text-lg font-semibold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent mb-4">
							💼 Your Smart Wallet
						</h3>
						{walletStatus?.exists ? (
							<div className="space-y-3">
								<div>
									<p className="text-sm font-medium text-gray-700">
										Safe Address
									</p>
									<p className="text-xs text-gray-500">
										{formatAddress(
											walletStatus.wallet?.smartAccount ||
												""
										)}
									</p>
								</div>
								<div>
									<p className="text-sm font-medium text-gray-700">
										Agent Address
									</p>
									<p className="text-xs text-gray-500">
										{formatAddress(
											walletStatus.wallet?.agentAddress ||
												""
										)}
									</p>
								</div>
								<div>
									<span
										className={`inline-block px-2 py-1 text-xs rounded-full ${
											walletStatus.wallet?.status ===
											"ACTIVE"
												? "bg-green-100 text-green-800"
												: "bg-red-100 text-red-800"
										}`}
									>
										{walletStatus.wallet?.status}
									</span>
								</div>
								<div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
									<button
										onClick={() => exportWallet()}
										disabled={!canExportEmbeddedWallet}
										className="w-full bg-white border text-gray-800 hover:bg-gray-50 font-medium py-2 px-3 rounded-md transition duration-200 disabled:opacity-50 text-sm"
									>
										Export Embedded Wallet
									</button>
									<button
										onClick={() => connectWallet()}
										disabled={!ready}
										className="w-full bg-white border text-gray-800 hover:bg-gray-50 font-medium py-2 px-3 rounded-md transition duration-200 disabled:opacity-50 text-sm"
									>
										Connect External Wallet
									</button>
								</div>
							</div>
						) : (
							<p className="text-sm text-gray-500">
								No wallet found
							</p>
						)}
					</div>

					{/* Calendar Status */}
					<div
						className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl p-6 border border-white/20 hover:shadow-2xl transition-all duration-700 animate-in slide-in-from-bottom-3"
						style={{ animationDelay: "200ms" }}
					>
						<h3 className="text-lg font-semibold bg-gradient-to-r from-green-600 to-teal-600 bg-clip-text text-transparent mb-4">
							📅 Calendar
						</h3>
						<div className="space-y-3">
							<button
								onClick={connectCalendar}
								disabled={loading}
								className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-md transition duration-200 disabled:bg-green-400"
							>
								Connect Google Calendar
							</button>
						</div>
					</div>

					{/* Quick Actions */}
					<div
						className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-xl p-6 border border-white/20 hover:shadow-2xl transition-all duration-700 animate-in slide-in-from-right-3"
						style={{ animationDelay: "400ms" }}
					>
						<h3 className="text-lg font-semibold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent mb-4">
							⚡ Quick Actions
						</h3>
						<div className="space-y-2">
							{!walletStatus?.exists && (
								<button
									onClick={() => setCurrentStep("onboard")}
									className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-md transition duration-200"
								>
									Setup Smart Wallet
								</button>
							)}
							{walletStatus?.exists &&
								walletStatus.wallet?.status === "ACTIVE" && (
									<button
										onClick={revokeAIWallet}
										disabled={loading}
										className="w-full bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-4 rounded-md transition duration-200 disabled:bg-red-400"
									>
										Revoke Agent Access
									</button>
								)}
						</div>
					</div>
				</div>

				{/* AI Transaction Panel */}
				{walletStatus?.exists &&
					walletStatus.wallet?.status === "ACTIVE" && (
						<div
							className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl p-6 sm:p-8 border border-white/20 animate-in slide-in-from-bottom-5 duration-700"
							style={{ animationDelay: "600ms" }}
						>
							<h3 className="text-xl font-bold bg-gradient-to-r from-orange-600 via-red-600 to-pink-600 bg-clip-text text-transparent mb-6">
								🤖 AI Transaction Testing
							</h3>
							<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
								<div>
									<label className="block text-sm font-medium text-gray-700 mb-1">
										To Address
									</label>
									<input
										type="text"
										value={txTo}
										onChange={(e) =>
											setTxTo(e.target.value)
										}
										className="w-full p-3 sm:p-4 border-2 border-gray-200/50 rounded-2xl focus:ring-4 focus:ring-orange-100 focus:border-orange-400 transition-all duration-300 bg-white/90 backdrop-blur-sm hover:bg-white shadow-sm hover:shadow-md text-sm sm:text-base"
										placeholder="0x..."
									/>
								</div>
								<div>
									<label className="block text-sm font-medium text-gray-700 mb-1">
										Value (ETH)
									</label>
									<input
										type="number"
										value={txValue}
										onChange={(e) =>
											setTxValue(e.target.value)
										}
										className="w-full p-3 sm:p-4 border-2 border-gray-200/50 rounded-2xl focus:ring-4 focus:ring-orange-100 focus:border-orange-400 transition-all duration-300 bg-white/90 backdrop-blur-sm hover:bg-white shadow-sm hover:shadow-md text-sm sm:text-base"
										placeholder="0.1"
										step="0.01"
									/>
								</div>
								<div className="sm:col-span-2 lg:col-span-1">
									<label className="block text-sm font-medium text-gray-700 mb-1">
										Data
									</label>
									<input
										type="text"
										value={txData}
										onChange={(e) =>
											setTxData(e.target.value)
										}
										className="w-full p-3 sm:p-4 border-2 border-gray-200/50 rounded-2xl focus:ring-4 focus:ring-orange-100 focus:border-orange-400 transition-all duration-300 bg-white/90 backdrop-blur-sm hover:bg-white shadow-sm hover:shadow-md text-sm sm:text-base"
										placeholder="0x..."
									/>
								</div>
							</div>
							<button
								onClick={executeAITransaction}
								disabled={loading}
								className="bg-gradient-to-r from-orange-600 via-red-600 to-pink-600 hover:from-orange-700 hover:via-red-700 hover:to-pink-700 text-white font-semibold py-4 px-8 rounded-2xl transition-all duration-300 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed transform hover:scale-[1.02] active:scale-[0.98] shadow-xl hover:shadow-2xl text-sm sm:text-base animate-pulse hover:animate-none"
							>
								{loading ? (
									<div className="flex items-center justify-center">
										<div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent mr-2"></div>
										Executing...
									</div>
								) : (
									"Execute AI Transaction"
								)}
							</button>
						</div>
					)}
			</div>
		),
		[
			walletStatus,
			loading,
			canExportEmbeddedWallet,
			exportWallet,
			connectWallet,
			ready,
			connectCalendar,
			revokeAIWallet,
			txTo,
			txValue,
			txData,
			executeAITransaction,
			handleLogout,
			setCurrentStep,
		]
	);

	return (
		<div className="min-h-screen bg-gradient-to-br from-violet-50 via-blue-50 to-cyan-50 py-4 sm:py-8 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
			{/* Animated Background Elements */}
			<div className="absolute inset-0 overflow-hidden pointer-events-none">
				<div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-blue-400/20 to-purple-600/20 rounded-full blur-3xl animate-pulse"></div>
				<div
					className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-br from-cyan-400/20 to-blue-600/20 rounded-full blur-3xl animate-pulse"
					style={{ animationDelay: "2s" }}
				></div>
				<div
					className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-br from-violet-400/10 to-pink-600/10 rounded-full blur-3xl animate-pulse"
					style={{ animationDelay: "4s" }}
				></div>
			</div>

			{/* Status Message */}
			{message && (
				<div className="fixed top-4 right-4 max-w-sm bg-white/90 backdrop-blur-lg border border-white/20 rounded-xl shadow-2xl p-4 z-50 animate-in slide-in-from-right-5 duration-300">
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
			<div className="container mx-auto max-w-7xl relative z-10">
				<div className="animate-in fade-in duration-500">
					{currentStep === "login" && <LoginStep />}
					{currentStep === "onboard" && <OnboardStep />}
					{currentStep === "delegate" && <DelegateStep />}
					{currentStep === "dashboard" && <DashboardStep />}
				</div>
			</div>
		</div>
	);
}
