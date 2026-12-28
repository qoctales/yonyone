import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LoginForm } from "@/components/auth/LoginForm";
import { SignUpForm } from "@/components/auth/SignUpForm";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

export default function Login() {
  const { session, isLoading } = useAuth();
  const [activeTab, setActiveTab] = useState("login");

  // If already authenticated, redirect to home
  if (!isLoading && session) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-zinc-50 dark:bg-zinc-950">
      <div className="w-full max-w-md space-y-8 bg-white dark:bg-zinc-900 p-8 rounded-2xl shadow-sm border border-zinc-200 dark:border-zinc-800">
        
        <div className="text-center">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-rose-400 to-orange-300 bg-clip-text text-transparent">
            YonyOne
          </h1>
          <p className="text-zinc-500 mt-2">The Marketplace of Intentions</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2 rounded-full bg-zinc-100 dark:bg-zinc-800 p-1 mb-8">
            <TabsTrigger value="login" className="rounded-full data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-700 data-[state=active]:text-rose-500 shadow-sm transition-all duration-300">
              Login
            </TabsTrigger>
            <TabsTrigger value="signup" className="rounded-full data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-700 data-[state=active]:text-rose-500 shadow-sm transition-all duration-300">
              Sign Up
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="login">
            <LoginForm />
          </TabsContent>
          
          <TabsContent value="signup">
            <SignUpForm />
          </TabsContent>
        </Tabs>
        
      </div>
    </div>
  );
}
