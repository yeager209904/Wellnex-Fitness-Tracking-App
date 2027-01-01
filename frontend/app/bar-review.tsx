import BarVideo from "@/components/BarVideo";
import StrengthScreen from "@/components/StrengthScreen";
import { useGlobalContext } from "@/lib/global-provider";

export default function BarReview() {
  const { user } = useGlobalContext();
  return (
    <StrengthScreen active="video" account={user ? "Profile" : "Sign in"}>
      <BarVideo />
    </StrengthScreen>
  );
}
