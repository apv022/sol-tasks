package tasks

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/apv022/sol/sdk/go/sol"
)

// memsol normally delivers every append immediately. While disconnected each
// device sees only the common prefix and its own local suffix. Reopen the apps
// after publishing both suffixes so local positions aren't used as merged cursors.
type offlineFeeds struct {
	sol.API
	pending []sol.Entry
	owner   string
}

func (f *offlineFeeds) Append(ctx context.Context, feed string, body any) (sol.Entry, error) {
	addr := sol.Address(f.owner, "tasks", feed)
	entries, err := f.Read(ctx, addr, 1, 500)
	if err != nil {
		return sol.Entry{}, err
	}
	raw, err := json.Marshal(body)
	if err != nil {
		return sol.Entry{}, err
	}
	entry := sol.Entry{Feed: addr, Pos: uint64(len(entries) + 1), Body: raw}
	f.pending = append(f.pending, entry)
	return entry, nil
}

func (f *offlineFeeds) Read(ctx context.Context, addr string, from uint64, limit int) ([]sol.Entry, error) {
	entries, err := f.API.Read(ctx, addr, from, limit)
	if err != nil {
		return nil, err
	}
	for _, e := range f.pending {
		if e.Feed == addr && e.Pos >= from && len(entries) < limit {
			entries = append(entries, e)
		}
	}
	return entries, nil
}

func (f *offlineFeeds) publish(t *testing.T) {
	t.Helper()
	for _, e := range f.pending {
		_, _, feed, err := sol.ParseAddress(e.Feed)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := f.API.Append(t.Context(), feed, e.Body); err != nil {
			t.Fatal(err)
		}
	}
}

func TestOfflineMoveAndComplete(t *testing.T) {
	for _, first := range []string{"move", "complete", "keep-open"} {
		t.Run(first, func(t *testing.T) {
			e := newEnv(t)
			left, right := e.alice.Devices[0], e.alice.AddDevice("phone", false)
			a, b := start(t, left, e.clk, "", false), start(t, right, e.clk, "", false)
			home, work := listID(t, a, "Home"), listID(t, a, "Work")
			reader := start(t, e.bob.Devices[0], e.clk, "", false)
			call(t, a, "tasks.share", map[string]any{"list": work, "person": "Bob", "mode": "read"})
			tid := id(call(t, a, "tasks.add", map[string]any{"list": home, "title": "Water", "repeat": "daily", "due": "2026-11-18"}), "task")
			get := func(d *App) map[string]any {
				return call(t, d, "tasks.get", map[string]any{"id": tid})["task"].(map[string]any)
			}
			get(b)
			fa, fb := &offlineFeeds{API: a.api, owner: a.me}, &offlineFeeds{API: b.api, owner: b.me}
			a.api, b.api = fa, fb
			call(t, a, "tasks.move", map[string]any{"id": tid, "from": home, "list": work})
			call(t, b, "tasks.complete", map[string]any{"id": tid})
			if get(a)["done"] != false || get(b)["list"] != home || get(b)["done"] != true {
				t.Fatal("devices not isolated")
			}
			completedAt := get(b)["done_at"]
			e.clk.set(e.clk.Now().Add(time.Hour))
			if first == "complete" {
				fa, fb = fb, fa
			}
			fa.publish(t)
			fb.publish(t)
			a, b = start(t, left, e.clk, "", false), start(t, right, e.clk, "", false)
			task := get(a)
			token, _ := task["completion_conflict"].(string)
			if token == "" || task["list"] != work || get(b)["completion_conflict"] != token {
				t.Fatalf("missing conflict: %v", task)
			}
			for _, args := range []map[string]any{{"id": tid}, {"id": tid, "resolve": "stale"}} {
				if _, err := tryCall(a, "tasks.complete", args); err == nil {
					t.Fatal("unguarded write discarded the conflict")
				}
			}
			if _, err := tryCall(b, "tasks.move", map[string]any{"id": tid, "list": home}); err == nil {
				t.Fatal("moved unresolved task")
			}
			apply := first != "keep-open"
			retry := map[string]any{"id": tid, "done": apply, "resolve": token}
			if get(reader)["completion_conflict"] != nil {
				t.Fatal("private conflict leaked to reader")
			}
			if _, err := tryCall(reader, "tasks.complete", retry); err == nil || !strings.HasPrefix(err.Error(), "forbidden:") {
				t.Fatalf("reader resolution: %v", err)
			}
			call(t, a, "tasks.complete", retry, true)
			if get(a)["done"] != false {
				t.Fatal("dry run wrote")
			}
			call(t, b, "tasks.complete", retry)
			if _, err := tryCall(a, "tasks.complete", retry); err == nil {
				t.Fatal("accepted stale resolution")
			}
			for _, d := range []*App{a, b} {
				got := get(d)
				if apply && got["done_at"] != completedAt {
					t.Fatalf("retry changed completion time: %v", got)
				}
				if got["done"] != apply || got["list"] != work || got["completion_conflict"] != nil {
					t.Fatalf("resolution: %v", got)
				}
				if all := tasksOf(t, call(t, d, "tasks.snapshot", nil)); len(all) != 2 {
					t.Fatalf("duplicated occurrence: %v", all)
				}
			}
		})
	}
}
