// File generated from our OpenAPI spec by Stainless. See CONTRIBUTING.md for details.

package ContexEngine_test

import (
	"context"
	"errors"
	"os"
	"testing"

	"github.com/sst/ContexEngine-sdk-go"
	"github.com/sst/ContexEngine-sdk-go/internal/testutil"
	"github.com/sst/ContexEngine-sdk-go/option"
)

func TestFindFilesWithOptionalParams(t *testing.T) {
	t.Skip("Prism tests are disabled")
	baseURL := "http://localhost:4010"
	if envURL, ok := os.LookupEnv("TEST_API_BASE_URL"); ok {
		baseURL = envURL
	}
	if !testutil.CheckTestServer(t, baseURL) {
		return
	}
	client := ContexEngine.NewClient(
		option.WithBaseURL(baseURL),
	)
	_, err := client.Find.Files(context.TODO(), ContexEngine.FindFilesParams{
		Query:     ContexEngine.F("query"),
		Directory: ContexEngine.F("directory"),
	})
	if err != nil {
		var apierr *ContexEngine.Error
		if errors.As(err, &apierr) {
			t.Log(string(apierr.DumpRequest(true)))
		}
		t.Fatalf("err should be nil: %s", err.Error())
	}
}

func TestFindSymbolsWithOptionalParams(t *testing.T) {
	t.Skip("Prism tests are disabled")
	baseURL := "http://localhost:4010"
	if envURL, ok := os.LookupEnv("TEST_API_BASE_URL"); ok {
		baseURL = envURL
	}
	if !testutil.CheckTestServer(t, baseURL) {
		return
	}
	client := ContexEngine.NewClient(
		option.WithBaseURL(baseURL),
	)
	_, err := client.Find.Symbols(context.TODO(), ContexEngine.FindSymbolsParams{
		Query:     ContexEngine.F("query"),
		Directory: ContexEngine.F("directory"),
	})
	if err != nil {
		var apierr *ContexEngine.Error
		if errors.As(err, &apierr) {
			t.Log(string(apierr.DumpRequest(true)))
		}
		t.Fatalf("err should be nil: %s", err.Error())
	}
}

func TestFindTextWithOptionalParams(t *testing.T) {
	t.Skip("Prism tests are disabled")
	baseURL := "http://localhost:4010"
	if envURL, ok := os.LookupEnv("TEST_API_BASE_URL"); ok {
		baseURL = envURL
	}
	if !testutil.CheckTestServer(t, baseURL) {
		return
	}
	client := ContexEngine.NewClient(
		option.WithBaseURL(baseURL),
	)
	_, err := client.Find.Text(context.TODO(), ContexEngine.FindTextParams{
		Pattern:   ContexEngine.F("pattern"),
		Directory: ContexEngine.F("directory"),
	})
	if err != nil {
		var apierr *ContexEngine.Error
		if errors.As(err, &apierr) {
			t.Log(string(apierr.DumpRequest(true)))
		}
		t.Fatalf("err should be nil: %s", err.Error())
	}
}
