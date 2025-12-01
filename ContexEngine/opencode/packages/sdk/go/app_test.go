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

func TestAppLogWithOptionalParams(t *testing.T) {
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
	_, err := client.App.Log(context.TODO(), ContexEngine.AppLogParams{
		Level:     ContexEngine.F(ContexEngine.AppLogParamsLevelDebug),
		Message:   ContexEngine.F("message"),
		Service:   ContexEngine.F("service"),
		Directory: ContexEngine.F("directory"),
		Extra: ContexEngine.F(map[string]interface{}{
			"foo": "bar",
		}),
	})
	if err != nil {
		var apierr *ContexEngine.Error
		if errors.As(err, &apierr) {
			t.Log(string(apierr.DumpRequest(true)))
		}
		t.Fatalf("err should be nil: %s", err.Error())
	}
}

func TestAppProvidersWithOptionalParams(t *testing.T) {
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
	_, err := client.App.Providers(context.TODO(), ContexEngine.AppProvidersParams{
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
