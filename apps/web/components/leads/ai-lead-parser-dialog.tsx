"use client";

import { FormEvent, useState } from "react";
import { Bot } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { parseAndCreateLead } from "@/lib/leads";
import type { AILeadParseResult } from "@/lib/leads";

type AILeadParserDialogProps = {
  open: boolean;
  onClose: () => void;
  onCreated: (result: AILeadParseResult) => Promise<void>;
};

export function AILeadParserDialog({ open, onClose, onCreated }: AILeadParserDialogProps) {
  const [message, setMessage] = useState("Need Ladakh trip for 4 people in June under 1 lakh");
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setParsing(true);
    setError(null);
    try {
      const result = await parseAndCreateLead(message.trim());
      await onCreated(result);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse inquiry");
    } finally {
      setParsing(false);
    }
  }

  return (
    <Dialog
      open={open}
      title="Parse inquiry with AI"
      description="Destination, dates, travelers, and budget will be extracted and saved as a new lead."
      onClose={parsing ? () => undefined : onClose}
    >
      <form className="space-y-4" onSubmit={handleSubmit}>
        <Textarea
          required
          className="min-h-36"
          maxLength={4000}
          placeholder="Paste a WhatsApp, email, or website inquiry"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        {error ? <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}</div> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={parsing} onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={parsing || !message.trim()}>
            <Bot className="h-4 w-4" />
            {parsing ? "Parsing..." : "Parse and create lead"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
