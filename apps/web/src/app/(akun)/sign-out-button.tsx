import { signOut } from "@/auth/actions";
import { textButton } from "@/components/styles";
import { SubmitButton } from "@/components/submit-button";
import { id } from "@/messages/id";

export function SignOutButton() {
  return (
    <form action={signOut} className="mt-6">
      <SubmitButton className={textButton} pendingText={id.account.signingOut}>
        {id.account.signOut}
      </SubmitButton>
    </form>
  );
}
