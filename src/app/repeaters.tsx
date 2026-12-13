import { Redirect } from 'expo-router';

/**
 * The separate Repeaters tab was merged into Callsigns. Keep the old route
 * working for deep links and for detail screens that still point at it.
 */
export default function RepeatersRedirect() {
  return <Redirect href="/directory" />;
}
