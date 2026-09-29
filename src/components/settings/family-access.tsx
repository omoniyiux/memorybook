"use client";

import { useActionState, useState } from "react";
import { Check, Copy } from "lucide-react";
import { inviteToFamily, removeMember, revokeInvitation, type InviteState } from "@/lib/actions/family";
import { idleForm } from "@/lib/forms";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/forms/submit-button";
import { FormMessage } from "@/components/forms/form-message";
import { Avatar } from "@/components/media/avatar";
import { Pill } from "@/components/ui/pill";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

type Member = { id: string; role: "OWNER" | "CONTRIBUTOR" | "VIEWER"; name: string; email: string; isYou: boolean };
type Invitation = { id: string; email: string; role: "OWNER" | "CONTRIBUTOR" | "VIEWER" };

export function FamilyAccess({
  familyId,
  canManage,
  members,
  invitations,
  className,
}: {
  familyId: string;
  canManage: boolean;
  currentUserId: string;
  members: Member[];
  invitations: Invitation[];
  className?: string;
}) {
  const [state, action] = useActionState<InviteState, FormData>(inviteToFamily, idleForm);
  const [inviting, setInviting] = useState(false);

  return (
    <div className={className}>
      <h3 className="marker">Who can see this</h3>

      <ul className="mt-5 flex flex-col gap-4">
        {members.map((member) => (
          <li key={member.id} className="flex items-center gap-3.5">
            <Avatar name={member.name} size={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.9375rem]">
                {member.name}
                {member.isYou && <span className="text-muted"> · you</span>}
              </p>
              <p className="caption truncate">{member.email}</p>
            </div>
            <Pill tone={member.role === "OWNER" ? "honey" : "neutral"}>{roleName(member.role)}</Pill>
            {canManage && !member.isYou && (
              <form action={removeMember}>
                <input type="hidden" name="memberId" value={member.id} />
                <SubmitButton variant="ghost" size="sm" pendingLabel="Removing…">
                  Remove
                </SubmitButton>
              </form>
            )}
          </li>
        ))}
      </ul>

      {invitations.length > 0 && (
        <ul className="mt-5 flex flex-col gap-3 border-t border-line pt-5">
          {invitations.map((invitation) => (
            <li key={invitation.id} className="flex items-center gap-3">
              <span className="min-w-0 flex-1 truncate text-[0.9375rem] text-muted">{invitation.email}</span>
              <Pill>Invited · {roleName(invitation.role)}</Pill>
              {canManage && (
                <form action={revokeInvitation}>
                  <input type="hidden" name="invitationId" value={invitation.id} />
                  <SubmitButton variant="ghost" size="sm" pendingLabel="Cancelling…">
                    Cancel
                  </SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {canManage &&
        (inviting ? (
          <form action={action} className="mt-6 border-t border-line pt-6" noValidate>
            <input type="hidden" name="familyId" value={familyId} />

            <div className="flex flex-col gap-4">
              <FormMessage state={state} />

              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                <Field label="Their email" htmlFor={`invite-${familyId}`} error={state.fieldErrors?.email}>
                  <Input
                    id={`invite-${familyId}`}
                    name="email"
                    type="email"
                    inputMode="email"
                    required
                    placeholder="grandma@example.com"
                  />
                </Field>

                <Field label="They can" htmlFor={`role-${familyId}`}>
                  <Select id={`role-${familyId}`} name="role" defaultValue="VIEWER">
                    <option value="VIEWER">View memories</option>
                    <option value="CONTRIBUTOR">Add memories too</option>
                  </Select>
                </Field>
              </div>

              <div className="flex items-center gap-3">
                <SubmitButton size="sm" pendingLabel="Creating…">
                  Create invitation
                </SubmitButton>
                <Button type="button" variant="ghost" size="sm" onClick={() => setInviting(false)}>
                  Cancel
                </Button>
              </div>

              {state.status === "success" && state.link && <InvitationLink link={state.link} />}
            </div>
          </form>
        ) : (
          <div className="mt-6">
            <Button type="button" variant="secondary" size="sm" onClick={() => setInviting(true)}>
              Invite family
            </Button>
          </div>
        ))}
    </div>
  );
}

/**
 * The invitation link, ready to be sent however this family already talks to
 * each other — which for most of them is WhatsApp, not email.
 */
function InvitationLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="rounded-[var(--radius-md)] bg-shade p-4">
      <p className="text-sm">Send them this link. It works once, and expires in two weeks.</p>
      <div className="mt-3 flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-[var(--radius-sm)] bg-surface px-3 py-2 text-xs">{link}</code>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(link).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            });
          }}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-[var(--radius-button)] border border-line bg-surface px-3 py-2 text-xs transition-colors",
            copied ? "border-sage text-ink" : "hover:border-line-strong",
          )}
        >
          {copied ? <Check size={13} strokeWidth={2} aria-hidden="true" /> : <Copy size={13} strokeWidth={1.8} aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function roleName(role: "OWNER" | "CONTRIBUTOR" | "VIEWER"): string {
  if (role === "OWNER") return "Owner";
  if (role === "CONTRIBUTOR") return "Contributor";
  return "Viewer";
}
