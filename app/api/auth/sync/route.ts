import { NextRequest, NextResponse } from 'next/server';
import { auth0 } from "@/lib/auth0";
import { supabaseAdmin } from "@/lib/supabase";

export const GET = async (request: NextRequest) => {
  try {
    const session = await auth0.getSession(request);
    
    if (!session || !session.user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { user } = session;

    // Sync user to Supabase
    const { error } = await supabaseAdmin
      .from('users')
      .upsert({
        auth0_id: user.sub,      // The critical link
        email: user.email,
        full_name: user.name,
        profile_picture: user.picture,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'auth0_id' });

    if (error) {
      console.error("Supabase Sync Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Query the user to get their onboarding status
    // Use order + limit to handle potential duplicate rows safely
    const { data: userDataResult, error: queryError } = await supabaseAdmin
      .from('users')
      .select('onboarding_completed')
      .eq('auth0_id', user.sub)
      .order('created_at', { ascending: false })
      .limit(1);

    if (queryError) {
      console.error("Error querying user onboarding status:", queryError);
      // Default to false if we can't query
      return NextResponse.json({ success: true, onboardingComplete: false });
    }

    // Extract the first row from the array result
    const userData = Array.isArray(userDataResult) ? (userDataResult[0] || null) : userDataResult;

    // Check onboarding status
    const onboardingComplete = !!userData?.onboarding_completed;

    return NextResponse.json({ success: true, onboardingComplete });
  } catch (error) {
    console.error("Sync route error:", error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
};
