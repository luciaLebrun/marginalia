import { HeadFrame, LoadingFrame, RowsFrame } from "@/components/LoadingFrame";

export default function Loading() {
  return (
    <LoadingFrame>
      <HeadFrame />
      <div className="pt-6">
        <RowsFrame rows={3} />
      </div>
    </LoadingFrame>
  );
}
