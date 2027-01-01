import BarVideo from "@/components/BarVideo";
import EditorialHeading from "@/components/EditorialHeading";
import StrengthScreen from "@/components/StrengthScreen";
import { useGlobalContext } from "@/lib/global-provider";

export default function BarReview() {
  const { user } = useGlobalContext();
  return (
    <StrengthScreen active="video" account={user ? "Profile" : "Sign in"}>
      <EditorialHeading title="Bar path" accent="review." description="Trace the bar through a side-view clip and check how it moves." />
      <BarVideo />
    </StrengthScreen>
  );
}
