/** A form problem shown inside the page (instead of a browser pop-up). Screen readers announce it. */
export default function FormError({ message, className = "" }) {
  if (!message) return null;
  return (
    <p role="alert" className={`rounded-lg border border-rose-300/60 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 ${className}`}>
      {message}
    </p>
  );
}

/** The message to show for a failed request: the server's own words, or a network hint. */
export const failMessage = (error, fallback) =>
  error?.status ? error.message || fallback : "Couldn't reach SriKode. Please check your connection and try again.";
