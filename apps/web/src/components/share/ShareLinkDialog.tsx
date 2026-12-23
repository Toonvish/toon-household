/**
 * The sheet that makes, shows and ends the share link of one thing (ADR 0023): a recipe or a note. The module says what a
 * visitor may do (`description`) and where the link is kept (`source`).
 */
import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import type { ShareLinkResponse } from "@toon/shared";
import { Copy, Link2, Send } from "lucide-react";
import { useState } from "react";
import { Button, ConfirmDialog, Dialog, ErrorState, Input, LoadingBlock, useToast } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useOnlineMutation } from "@/lib/online-write";
import { useCanMutate } from "@/lib/session";
import { copyToClipboard } from "@/lib/share";

export interface ShareLinkSource {
  queryKey: QueryKey;
  load: (signal: AbortSignal) => Promise<ShareLinkResponse>;
  create: () => Promise<ShareLinkResponse>;
  end: () => Promise<void>;
  /** What else shows whether the thing is shared; default: the link alone. */
  invalidateKey?: QueryKey;
}

export interface ShareLinkDialogProps {
  open: boolean;
  onClose: () => void;
  /** The shared thing's title: content, it goes into the share sheet of the phone. */
  name: string;
  /** What somebody with the link can do and see. */
  description: string;
  source: ShareLinkSource;
}

export function ShareLinkDialog({ open, onClose, name, description, source }: ShareLinkDialogProps) {
  const t = useT();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { canMutate, reason } = useCanMutate();
  const [ending, setEnding] = useState(false);
  const query = useQuery({
    queryKey: source.queryKey,
    queryFn: ({ signal }) => source.load(signal),
    enabled: open,
    // Another member may have made or ended it.
    staleTime: 0,
  });
  const create = useOnlineMutation((_: void) => source.create(), source.invalidateKey ?? source.queryKey);
  const end = useOnlineMutation((_: void) => source.end(), source.invalidateKey ?? source.queryKey);
  const share = query.data?.share;

  async function copy(url: string) {
    if (await copyToClipboard(url)) toast.success(t("common.share.copied"));
    else toast.error(t("common.share.copyFailed"));
  }

  return (
    <>
      <Dialog
        open={open && !ending}
        onClose={onClose}
        title={t("common.share.title")}
        description={description}
        size="sm"
        footer={
          share ? (
            <Button variant="ghost" fullWidth disabled={!canMutate} title={reason} onClick={() => setEnding(true)}>
              {t("common.share.end")}
            </Button>
          ) : undefined
        }
      >
        {share ? (
          <div className="flex flex-col gap-3">
            <Input
              label={t("common.share.link")}
              value={share.url}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
            />
            {typeof navigator.share === "function" ? (
              <Button
                fullWidth
                leftIcon={<Send className="size-5" />}
                // Closing the phone's share sheet rejects: nothing to report, the link is still on the screen.
                onClick={() => void navigator.share({ title: name, url: share.url }).catch(() => undefined)}
              >
                {t("common.share.send")}
              </Button>
            ) : null}
            <Button
              fullWidth
              variant={typeof navigator.share === "function" ? "secondary" : "primary"}
              leftIcon={<Copy className="size-5" />}
              onClick={() => void copy(share.url)}
            >
              {t("common.share.copy")}
            </Button>
          </div>
        ) : query.data ? (
          <Button
            fullWidth
            loading={create.isPending}
            disabled={!canMutate}
            title={reason}
            leftIcon={<Link2 className="size-5" />}
            onClick={() =>
              create.mutate(undefined, {
                onSuccess: (made) => queryClient.setQueryData(source.queryKey, made),
                onError: (error) => toast.fromError(error),
              })
            }
          >
            {t("common.share.create")}
          </Button>
        ) : query.isError ? (
          <ErrorState inline error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <LoadingBlock />
        )}
      </Dialog>
      <ConfirmDialog
        open={open && ending}
        onClose={() => setEnding(false)}
        destructive
        title={t("common.share.endTitle")}
        description={t("common.share.endBody")}
        confirmLabel={t("common.share.end")}
        onConfirm={() =>
          new Promise<void>((resolve, reject) => {
            end.mutate(undefined, {
              onSuccess: () => {
                queryClient.setQueryData<ShareLinkResponse>(source.queryKey, { share: null });
                toast.success(t("common.share.ended"));
                resolve();
              },
              onError: (error) => {
                toast.fromError(error);
                reject(error);
              },
            });
          })
        }
      />
    </>
  );
}
