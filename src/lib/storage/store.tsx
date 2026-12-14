"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { createSeedState } from "../data/seed";
import {
  applyAddCatalogTool,
  applyDecideGate,
  applyRemoveCatalogTool,
  applySubmitIntake,
  applyUpdateOutboxStatus,
  applyUpdatePolicy,
  getStoredWorkspaceId,
  loadLocalState,
  resetLocalState,
  sanitizeWorkspaceId,
  saveLocalState,
  setStoredWorkspaceId,
} from "./local-store";
import {
  ApprovedTool,
  GateLane,
  GateStatus,
  GovernancePolicy,
  OutboxMessage,
  SubmitIntakePayload,
  VendorIntakeAppState,
  VendorIntakeRecord,
} from "./types";

export interface ToastNotice {
  id: string;
  tone: "success" | "info" | "warning" | "error";
  title: string;
  detail?: string;
}

export type StorageMode = "loading" | "supabase" | "local";

interface VendorStoreContextValue {
  state: VendorIntakeAppState;
  storageMode: StorageMode;
  workspaceId: string;
  isHydrated: boolean;
  isMutating: boolean;
  mutationLabel: string;
  toast: ToastNotice | null;
  dismissToast: () => void;
  pushToast: (notice: Omit<ToastNotice, "id">) => void;
  switchWorkspace: (nextId: string) => Promise<void>;
  submitIntake: (
    payload: SubmitIntakePayload
  ) => Promise<VendorIntakeRecord | null>;
  decideGate: (params: {
    intakeId: string;
    lane: GateLane;
    decision: Exclude<GateStatus, "PENDING">;
    reviewerName: string;
    conditionalNote?: string;
  }) => Promise<VendorIntakeRecord | null>;
  addCatalogTool: (tool: Omit<ApprovedTool, "id">) => Promise<void>;
  removeCatalogTool: (toolId: string) => Promise<void>;
  updatePolicy: (policy: GovernancePolicy) => Promise<void>;
  dispatchOutboxWebhook: (
    outboxId: string,
    webhookUrl: string
  ) => Promise<void>;
  resetWorkspace: () => Promise<void>;
}

const VendorStoreContext = createContext<VendorStoreContextValue | null>(null);

export function VendorStoreProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setState] = useState<VendorIntakeAppState>(() =>
    createSeedState()
  );
  const [storageMode, setStorageMode] = useState<StorageMode>("loading");
  const [workspaceId, setWorkspaceId] = useState<string>("default");
  const [isHydrated, setIsHydrated] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [mutationLabel, setMutationLabel] = useState("");
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const dismissToast = useCallback(() => setToast(null), []);

  const pushToast = useCallback((notice: Omit<ToastNotice, "id">) => {
    const id = `toast-${Date.now().toString(36)}`;
    setToast({ id, ...notice });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5500);
    return () => clearTimeout(t);
  }, [toast]);

  const hydrateWorkspace = useCallback(async (wsId: string) => {
    const cleanId = sanitizeWorkspaceId(wsId);
    setStoredWorkspaceId(cleanId);

    try {
      const res = await fetch(
        `/api/workspace?workspaceId=${encodeURIComponent(cleanId)}`,
        {
          headers: { "x-vendorintake-workspace": cleanId },
          cache: "no-store",
        }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          storageMode: "supabase" | "local";
          state: VendorIntakeAppState | null;
        };
        if (json.storageMode === "supabase" && json.state) {
          setWorkspaceId(cleanId);
          setState(json.state);
          saveLocalState(json.state);
          setStorageMode("supabase");
          setIsHydrated(true);
          return;
        }
      }
    } catch {
      // Fall back to local browser store
    }

    const local = loadLocalState();
    setWorkspaceId(cleanId);
    setState(local);
    setStorageMode("local");
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    let active = true;
    const initialWs = getStoredWorkspaceId();
    (async () => {
      if (!active) return;
      await hydrateWorkspace(initialWs);
    })();
    return () => {
      active = false;
    };
  }, [hydrateWorkspace]);

  const switchWorkspace = useCallback(
    async (nextId: string) => {
      setIsMutating(true);
      setMutationLabel("Switching workspace...");
      try {
        await hydrateWorkspace(nextId);
        pushToast({
          tone: "info",
          title: "Workspace switched",
          detail: `Active workspace: ${sanitizeWorkspaceId(nextId)}`,
        });
      } finally {
        setIsMutating(false);
        setMutationLabel("");
      }
    },
    [hydrateWorkspace, pushToast]
  );

  const runWorkspaceMutation = useCallback(
    async <T,>(
      label: string,
      serverBody: Record<string, unknown>,
      localReducer: () => { nextState: VendorIntakeAppState; result: T }
    ): Promise<T> => {
      setIsMutating(true);
      setMutationLabel(label);
      try {
        if (storageMode === "supabase") {
          const res = await fetch("/api/workspace", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-vendorintake-workspace": workspaceId,
            },
            body: JSON.stringify({ ...serverBody, workspaceId }),
          });
          const json = (await res.json()) as {
            storageMode?: "supabase" | "local";
            state?: VendorIntakeAppState;
            createdIntake?: VendorIntakeRecord;
            updatedIntake?: VendorIntakeRecord;
            error?: string;
          };
          if (!res.ok) {
            throw new Error(json.error || "Workspace update failed.");
          }
          if (json.storageMode === "supabase" && json.state) {
            setState(json.state);
            saveLocalState(json.state);
            return (json.createdIntake ??
              json.updatedIntake ??
              json.state) as unknown as T;
          }
        }

        const { nextState, result } = localReducer();
        setState(nextState);
        saveLocalState(nextState);
        return result;
      } finally {
        setIsMutating(false);
        setMutationLabel("");
      }
    },
    [storageMode, workspaceId]
  );

  const submitIntake = useCallback(
    async (payload: SubmitIntakePayload): Promise<VendorIntakeRecord | null> => {
      try {
        const created = await runWorkspaceMutation<VendorIntakeRecord>(
          "Recording vendor intake and updating stage gates...",
          { type: "submit_intake", payload },
          () => {
            const { nextState, createdIntake } = applySubmitIntake(
              state,
              payload
            );
            return { nextState, result: createdIntake };
          }
        );
        pushToast({
          tone: created.autoBlocked ? "warning" : "success",
          title: created.autoBlocked
            ? `${created.toolName} auto-blocked by InfoSec gate`
            : `${created.toolName} submitted to stage gates`,
          detail: `Risk Index ${created.finalRiskScore}/100${created.overlapAlert ? ` | Overlap with ${created.overlapAlert.matchedToolName}` : ""}`,
        });
        return created;
      } catch (err) {
        pushToast({
          tone: "error",
          title: "Submission failed",
          detail:
            err instanceof Error ? err.message : "Could not submit intake.",
        });
        return null;
      }
    },
    [pushToast, runWorkspaceMutation, state]
  );

  const decideGate = useCallback(
    async (params: {
      intakeId: string;
      lane: GateLane;
      decision: Exclude<GateStatus, "PENDING">;
      reviewerName: string;
      conditionalNote?: string;
    }): Promise<VendorIntakeRecord | null> => {
      try {
        const updated = await runWorkspaceMutation<VendorIntakeRecord>(
          "Recording stakeholder gate decision...",
          { type: "decide_gate", ...params },
          () => {
            const { nextState, updatedIntake } = applyDecideGate(state, params);
            return { nextState, result: updatedIntake };
          }
        );
        pushToast({
          tone: params.decision === "REJECTED" ? "warning" : "success",
          title: `${params.lane.toUpperCase()} gate ${params.decision.toLowerCase()}`,
          detail: `${updated.toolName} status is now ${updated.status.replace(/_/g, " ")}.`,
        });
        return updated;
      } catch (err) {
        pushToast({
          tone: "error",
          title: "Gate validation error",
          detail:
            err instanceof Error
              ? err.message
              : "Could not record gate decision.",
        });
        return null;
      }
    },
    [pushToast, runWorkspaceMutation, state]
  );

  const addCatalogTool = useCallback(
    async (tool: Omit<ApprovedTool, "id">) => {
      try {
        await runWorkspaceMutation(
          "Adding tool to approved corporate catalog...",
          { type: "add_catalog_tool", tool },
          () => {
            const nextState = applyAddCatalogTool(state, tool);
            return { nextState, result: undefined };
          }
        );
        pushToast({
          tone: "success",
          title: "Approved tool registered",
          detail: `${tool.toolName} added to Shadow-AI overlap catalog.`,
        });
      } catch (err) {
        pushToast({
          tone: "error",
          title: "Catalog update failed",
          detail: err instanceof Error ? err.message : "Failed to add tool.",
        });
      }
    },
    [pushToast, runWorkspaceMutation, state]
  );

  const removeCatalogTool = useCallback(
    async (toolId: string) => {
      try {
        await runWorkspaceMutation(
          "Updating approved catalog...",
          { type: "remove_catalog_tool", toolId },
          () => {
            const nextState = applyRemoveCatalogTool(state, toolId);
            return { nextState, result: undefined };
          }
        );
        pushToast({
          tone: "info",
          title: "Catalog tool removed",
        });
      } catch (err) {
        pushToast({
          tone: "error",
          title: "Removal failed",
          detail: err instanceof Error ? err.message : "Failed to remove tool.",
        });
      }
    },
    [pushToast, runWorkspaceMutation, state]
  );

  const updatePolicy = useCallback(
    async (policy: GovernancePolicy) => {
      try {
        await runWorkspaceMutation(
          "Recalculating risk scores with updated policy...",
          { type: "update_policy", policy },
          () => {
            const nextState = applyUpdatePolicy(state, policy);
            return { nextState, result: undefined };
          }
        );
        pushToast({
          tone: "success",
          title: "Governance rules updated",
          detail: "Risk scores and Shadow-AI thresholds recalculated.",
        });
      } catch (err) {
        pushToast({
          tone: "error",
          title: "Invalid policy configuration",
          detail: err instanceof Error ? err.message : "Policy update failed.",
        });
      }
    },
    [pushToast, runWorkspaceMutation, state]
  );

  const dispatchOutboxWebhook = useCallback(
    async (outboxId: string, webhookUrl: string) => {
      const targetMsg = state.outbox.find((m) => m.id === outboxId);
      if (!targetMsg) return;

      setIsMutating(true);
      setMutationLabel("Validating SSRF guard and dispatching webhook...");
      try {
        const res = await fetch("/api/webhooks/dispatch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            webhookUrl,
            payload: {
              subject: targetMsg.subject,
              channel: targetMsg.channel,
              recipient: targetMsg.recipient,
              preview: targetMsg.bodyPreview,
              ...targetMsg.payloadJson,
            },
          }),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          blockedSsrf?: boolean;
          error?: string;
        };

        const nextStatus: OutboxMessage["deliveryStatus"] = json.ok
          ? "dispatched"
          : json.blockedSsrf
            ? "blocked_ssrf"
            : "failed";

        await runWorkspaceMutation(
          "Recording webhook dispatch status...",
          {
            type: "update_outbox_status",
            outboxId,
            deliveryStatus: nextStatus,
          },
          () => {
            const nextState = applyUpdateOutboxStatus(
              state,
              outboxId,
              nextStatus
            );
            return { nextState, result: undefined };
          }
        );

        pushToast({
          tone: json.ok ? "success" : "warning",
          title: json.ok
            ? "Webhook dispatched"
            : json.blockedSsrf
              ? "Webhook blocked by Anti-SSRF guard"
              : "Webhook delivery failed",
          detail: json.error,
        });
      } finally {
        setIsMutating(false);
        setMutationLabel("");
      }
    },
    [pushToast, runWorkspaceMutation, state]
  );

  const resetWorkspace = useCallback(async () => {
    try {
      await runWorkspaceMutation(
        "Resetting workspace to sample procurement packet state...",
        { type: "reset_workspace" },
        () => {
          const nextState = resetLocalState();
          return { nextState, result: undefined };
        }
      );
      pushToast({
        tone: "info",
        title: "Workspace reset",
        detail: "Restored realistic sample procurement cases and catalog.",
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: "Reset failed",
        detail: err instanceof Error ? err.message : "Could not reset workspace.",
      });
    }
  }, [pushToast, runWorkspaceMutation]);

  return (
    <VendorStoreContext.Provider
      value={{
        state,
        storageMode,
        workspaceId,
        isHydrated,
        isMutating,
        mutationLabel,
        toast,
        dismissToast,
        pushToast,
        switchWorkspace,
        submitIntake,
        decideGate,
        addCatalogTool,
        removeCatalogTool,
        updatePolicy,
        dispatchOutboxWebhook,
        resetWorkspace,
      }}
    >
      {children}
    </VendorStoreContext.Provider>
  );
}

export function useVendorStore(): VendorStoreContextValue {
  const ctx = useContext(VendorStoreContext);
  if (!ctx) {
    throw new Error("useVendorStore must be used inside VendorStoreProvider");
  }
  return ctx;
}
