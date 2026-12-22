"use client";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Star, Columns3, Sparkles, StickyNote, Pencil, Trash2, ClipboardList, Send, ChevronLeft, GitBranch } from "lucide-react";
import { useQuery } from "@/lib/hooks";
import { LISTING_STATUS, SIZE_SHORT, DEFAULT_GRAD_YEAR } from "@/lib/constants";
import { industryName } from "@/lib/industries-data";
import { addNote, deleteCompany, recordView } from "@/lib/services/companies";
import { getOrCreateApplication, setApplicationStatus } from "@/lib/services/applications";
import { runResearch } from "@/lib/services/research";
import { Badge, Button, EmptyState, ErrorBox, LoadingBlock, Modal, Tabs, Textarea, useToast, cx } from "@/components/ui";
import { CompanyFormModal, CompanyLogo, DataBadges, OriginNote, RecruitmentBadge, useCompanyActions } from "@/components/company";
import { useSession } from "@/components/providers";
import { loadCompanyBundle } from "./data";
import { BasicTab } from "./basic";
import { BusinessTab } from "./business";
import { IndustryTab } from "./industry";
import { FinancialTab } from "./financial";
import { RecruitTab } from "./recruit";
import { WorkstyleTab } from "./workstyle";
import { SelectionTab } from "./selection";
import { AiTab } from "./ai";

type Tab = "basic" | "business" | "industry" | "financial" | "recruit" | "work" | "selection" | "ai";
const TABS: { id: Tab; label: string }[] = [
  { id: "basic", label: "基本情報" }, { id: "business", label: "事業研究" }, { id: "industry", label: "業界・競合" },
  { id: "financial", label: "財務情報" }, { id: "recruit", label: "採用情報" }, { id: "work", label: "待遇・働き方" },
  { id: "selection", label: "選考記録" }, { id: "ai", label: "AI分析" },
];

function DetailInner() {
  const { id } = useParams<{ id: string }>();
  const sp = useSearchParams();
  const router = useRouter();
  const tab = (sp.get("tab") as Tab) || "basic";
  const setTab = (t: Tab) => router.replace(`/companies/${id}?tab=${t}`, { scroll: false });
  const { data, error, loading, reload } = useQuery(`company:${id}`, (r) => loadCompanyBundle(r, id));
  const { status } = useSession();
  const { toast, confirm } = useToast();
  const actions = useCompanyActions();
  const [edit, setEdit] = useState(false);
  const [memo, setMemo] = useState(false);
  const [memoText, setMemoText] = useState("");
  const [researching, setResearching] = useState(false);
  const viewed = useRef<string | null>(null);

  useEffect(() => {
    if (data?.company && viewed.current !== id) { viewed.current = id; void recordView(id); }
  }, [data?.company, id]);

  if (loading && !data) return <LoadingBlock />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <EmptyState title="企業が見つかりません" action={<Link href="/companies"><Button>企業データベースへ</Button></Link>}>削除されたか、URLが正しくありません。</EmptyState>;
  const { company: c } = data;
  const rec = data.recruitment.find((r) => r.graduation_year === DEFAULT_GRAD_YEAR) ?? null;
  const appStatus = data.application ? data.statuses.find((s) => s.key === data.application!.status)?.label ?? data.application.status : null;

  const research = async () => {
    setResearching(true);
    try { await runResearch(c); toast("AI調査が完了しました。AI分析タブで内容を確認してください"); setTab("ai"); }
    catch (e) { toast(e instanceof Error ? e.message : String(e), "error"); }
    finally { setResearching(false); }
  };
  const entry = async () => {
    const app = await getOrCreateApplication(c.id, "entered");
    if (app.status !== "entered" && ["not_considered", "interested", "researching", "plan_entry"].includes(app.status)) await setApplicationStatus(app, "entered");
    toast("エントリー済みとして選考管理に登録しました");
  };
  const remove = async () => {
    if (!(await confirm(`「${c.name}」を削除します。応募・選考記録・メモ・調査履歴・関連ファイルも削除されます。`, { danger: true, ok: "削除する" }))) return;
    await deleteCompany(c.id);
    toast("削除しました");
    router.push("/companies");
  };
  const saveMemo = async () => {
    try { await addNote(c.id, memoText); setMemoText(""); setMemo(false); toast("メモを追加しました"); }
    catch (e) { toast(e instanceof Error ? e.message : String(e), "error"); }
  };

  return (
    <div>
      <Link href="/companies" className="mb-3 inline-flex items-center gap-1 text-xs text-muted hover:text-ink"><ChevronLeft className="size-3.5" />企業データベース</Link>
      <div className="mb-4 flex flex-col gap-4 rounded-lg border border-line bg-white p-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 gap-3">
          <CompanyLogo company={c} size={52} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h1 className="text-xl font-semibold text-ink">{c.name}</h1>
              <DataBadges company={c} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
              {data.industryIds.map((i) => <Link key={i} href={`/industries/${i}`}><Badge tone="navy">{industryName(i)}</Badge></Link>)}
              {c.prefecture && <span>{c.prefecture}</span>}
              {c.size_category !== "unknown" && <span>・{SIZE_SHORT[c.size_category]}</span>}
              {c.listing_status !== "unknown" && <span>・{LISTING_STATUS[c.listing_status]}</span>}
              <RecruitmentBadge status={rec?.status} />
              {appStatus && <Badge tone="green">選考: {appStatus}</Badge>}
            </div>
            <div className="mt-1"><OriginNote company={c} /></div>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 lg:max-w-[480px] lg:justify-end">
          <Button size="sm" onClick={() => actions.favorite(c.id)} icon={<Star className={cx("size-4", data.saved?.is_favorite && "fill-amber-400 text-amber-500")} />}>{data.saved?.is_favorite ? "お気に入り済" : "お気に入り"}</Button>
          <Button size="sm" onClick={entry} icon={<Send className="size-4" />}>エントリー登録</Button>
          <Button size="sm" onClick={() => actions.compare(c.id)} icon={<Columns3 className="size-4" />}>比較に追加</Button>
          <Button size="sm" variant="primary" onClick={research} loading={researching} disabled={!status?.openai} title={!status?.openai ? "OPENAI_API_KEY が未設定です" : undefined} icon={<Sparkles className="size-4" />}>AI調査</Button>
          <Button size="sm" onClick={() => setMemo(true)} icon={<StickyNote className="size-4" />}>メモ追加</Button>
          <Button size="sm" onClick={() => setTab("selection")} icon={<ClipboardList className="size-4" />}>選考情報登録</Button>
          <Link href={`/explore?mode=related&company=${c.id}`}><Button size="sm" variant="ghost" icon={<GitBranch className="size-4" />}>関連企業</Button></Link>
          <Button size="sm" variant="ghost" onClick={() => setEdit(true)} icon={<Pencil className="size-4" />}>編集</Button>
          <Button size="sm" variant="ghost" onClick={remove} icon={<Trash2 className="size-4 text-red-600" />} aria-label="削除" />
        </div>
      </div>

      <Tabs tabs={TABS} value={tab} onChange={setTab} className="mb-4" />
      {tab === "basic" && <BasicTab b={data} onEdit={() => setEdit(true)} />}
      {tab === "business" && <BusinessTab b={data} onEdit={() => setEdit(true)} />}
      {tab === "industry" && <IndustryTab b={data} />}
      {tab === "financial" && <FinancialTab b={data} />}
      {tab === "recruit" && <RecruitTab b={data} />}
      {tab === "work" && <WorkstyleTab b={data} onGo={setTab} />}
      {tab === "selection" && <SelectionTab b={data} />}
      {tab === "ai" && <AiTab b={data} />}

      <CompanyFormModal open={edit} onClose={() => setEdit(false)} company={c} />
      <Modal open={memo} onClose={() => setMemo(false)} title="メモを追加" footer={<><Button onClick={() => setMemo(false)}>キャンセル</Button><Button variant="primary" onClick={saveMemo}>保存</Button></>}>
        <Textarea rows={5} value={memoText} onChange={(e) => setMemoText(e.target.value)} placeholder="説明会で聞いたこと、気になった点など" autoFocus aria-label="メモ" />
      </Modal>
    </div>
  );
}

export default function CompanyDetailPage() {
  return <Suspense><DetailInner /></Suspense>;
}
