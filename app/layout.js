import './globals.css';

export const metadata = {
  title: 'TI Cycles – Ride Your Way',
  description: 'Choose Your Ride. Own Your Journey. A 3D cycling game by TI Cycles of India.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#0b0d12',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
