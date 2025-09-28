"use client";
import { useState } from "react";
import { useLoginWithEmail, useSendTransaction } from "@privy-io/react-auth";

export default function LoginWithEmail() {
	const [email, setEmail] = useState("");
	const [code, setCode] = useState("");
	const [isLoading, setIsLoading] = useState(false);
	const [codeSent, setCodeSent] = useState(false);
	const [error, setError] = useState("");
	const { sendCode, loginWithCode } = useLoginWithEmail();

	const handleSendCode = async () => {
		if (!email) {
			setError("Please enter an email address");
			return;
		}

		setIsLoading(true);
		setError("");

		try {
			await sendCode({ email });
			setCodeSent(true);
		} catch (err) {
			setError("Failed to send verification code. Please try again.");
			console.error(err);
		} finally {
			setIsLoading(false);
		}
	};

	const handleLogin = async () => {
		if (!code) {
			setError("Please enter the verification code");
			return;
		}

		setIsLoading(true);
		setError("");

		try {
			await loginWithCode({ code });
			// Successful login is handled by Privy
		} catch (err) {
			setError("Invalid verification code. Please try again.");
			console.error(err);
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<div className="w-full max-w-md mx-auto bg-white rounded-xl shadow-md overflow-hidden p-6">
			<h2 className="text-2xl font-bold text-center mb-6">
				Login with Email
			</h2>

			{error && (
				<div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
					{error}
				</div>
			)}

			{!codeSent ? (
				<div className="space-y-4">
					<div>
						<label
							htmlFor="email"
							className="block text-sm font-medium text-gray-700 mb-1"
						>
							Email Address
						</label>
						<input
							id="email"
							type="email"
							value={email}
							onChange={(e) => setEmail(e.currentTarget.value)}
							className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
							placeholder="you@example.com"
							disabled={isLoading}
						/>
					</div>

					<button
						onClick={handleSendCode}
						disabled={isLoading}
						className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md transition duration-200 disabled:bg-blue-400"
					>
						{isLoading ? "Sending..." : "Send Verification Code"}
					</button>
				</div>
			) : (
				<div className="space-y-4">
					<div>
						<label
							htmlFor="code"
							className="block text-sm font-medium text-gray-700 mb-1"
						>
							Verification Code
						</label>
						<input
							id="code"
							type="text"
							value={code}
							onChange={(e) => setCode(e.currentTarget.value)}
							className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
							placeholder="Enter code"
							disabled={isLoading}
						/>
					</div>

					<button
						onClick={handleLogin}
						disabled={isLoading}
						className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md transition duration-200 disabled:bg-blue-400"
					>
						{isLoading ? "Logging in..." : "Login"}
					</button>

					<button
						onClick={() => {
							setCodeSent(false);
							setCode("");
						}}
						className="w-full text-blue-600 hover:text-blue-800 font-medium py-2 px-4 rounded-md transition duration-200 text-center"
					>
						Use a different email
					</button>
				</div>
			)}
		</div>
	);
}
