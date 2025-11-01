"use client";

import { useUser } from "@auth0/nextjs-auth0/client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LandingPage } from "@/components/pages/landing-page";

export default function Home() {
  const { user, isLoading } = useUser();
  const router = useRouter();
  const [isCheckingOnboarding, setIsCheckingOnboarding] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    
    // IF LOGGED IN: Check Database and Redirect
    if (user) {
      setIsCheckingOnboarding(true);
      fetch('/api/auth/sync')
        .then((res) => res.json())
        .then((data) => {
          if (data.onboardingComplete === true) {
            router.push('/dashboard');
          } else {
            router.push('/onboarding');
          }
        })
        .catch((err) => {
          console.error('Error checking onboarding status:', err);
          // Default to onboarding if check fails
          router.push('/onboarding');
        })
        .finally(() => {
          setIsCheckingOnboarding(false);
        });
    }
  }, [user, isLoading, router]);

  // Show loader while Auth0 is loading OR while we're checking database after login
  if (isLoading || (user && isCheckingOnboarding)) {
    return (
      <div className="flex h-screen items-center justify-center bg-zinc-950 text-white">
        Loading...
      </div>
    );
  }

  // IF NOT LOGGED IN: Show Landing Page
  if (!user) {
    return (
      <main className="dark min-h-screen w-full">
        <LandingPage 
          onGetStarted={() => window.location.href = "/auth/login"} 
          onSignIn={() => window.location.href = "/auth/login"} 
        />
      </main>
    );
  }

  // If logged in but redirect hasn't happened yet, show loader
  return (
    <div className="flex h-screen items-center justify-center bg-zinc-950 text-white">
      Loading...
    </div>
  );
}
