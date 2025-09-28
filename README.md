# CalendeFi - AI-Powered Calendar Finance

A beautiful, modern web application that combines AI-powered calendar management with multi-chain DeFi wallet capabilities.

## Features

-   🔐 **Secure Authentication** - Email-based login with Privy
-   📅 **Google Calendar Integration** - Seamless calendar connection for scheduling
-   💼 **Multi-Chain Smart Wallets** - Safe smart accounts across multiple blockchains
-   💰 **Individual Wallet Funding** - Easy funding interface for each chain
-   🤖 **AI-Powered Automation** - Schedule and automate DeFi transactions
-   🎨 **Beautiful UI** - Modern, responsive design with smooth animations
-   🌐 **Environment Support** - Configurable API endpoints for different environments

## User Flow

### 3-Step Setup Process

1. **📧 Email Login** - Sign in with your email address
2. **📅 Connect Google Calendar** - Link your Google Calendar for scheduling
3. **💳 Enable Smart Wallets** - Create multi-chain smart wallets
4. **💰 Fund Individual Wallets** - Add funds to wallets on different chains

## Environment Configuration

Create a `.env.local` file in the root directory with the following configuration:

```env
# API Configuration
NEXT_PUBLIC_API_BASE_URL=http://localhost:3000

# For production, change to your actual domain:
# NEXT_PUBLIC_API_BASE_URL=https://your-production-domain.com
```

## Getting Started

1. Install dependencies:

    ```bash
    npm install
    ```

2. Set up your environment variables (see above)

3. Run the development server:

    ```bash
    npm run dev
    ```

4. Open [http://localhost:3000](http://localhost:3000) in your browser

## Tech Stack

-   **Next.js 15** - React framework
-   **TypeScript** - Type safety
-   **Tailwind CSS 4** - Styling and animations
-   **Privy** - Authentication and wallet management
-   **Safe** - Smart account infrastructure

## UI Features

-   **Glassmorphism Design** - Modern backdrop blur effects
-   **Smooth Animations** - Entrance animations and hover effects
-   **Gradient Text** - Beautiful gradient text effects
-   **Responsive Layout** - Mobile-first responsive design
-   **Interactive Elements** - Hover states and loading animations
-   **Status Notifications** - Real-time feedback system

## Project Structure

```
src/
├── app/
│   ├── globals.css      # Global styles
│   ├── layout.tsx       # Root layout
│   └── page.tsx         # Main application component
└── providers/
    ├── Privy.tsx        # Privy authentication provider
    └── wallet.tsx       # Wallet configuration
```

## Development

The application uses environment variables to configure API endpoints. By default, it uses `http://localhost:3000` for development, but you can override this by setting `NEXT_PUBLIC_API_BASE_URL` in your `.env.local` file.

## Deployment

For production deployment:

1. Set the `NEXT_PUBLIC_API_BASE_URL` environment variable to your production API URL
2. Build the application: `npm run build`
3. Start the production server: `npm start`

## License

This project is private and proprietary.
