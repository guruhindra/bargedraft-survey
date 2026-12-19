const fs = require('fs');
const path = require('path');

const targetDir = path.resolve(
  __dirname,
  '..',
  'android',
  'app',
  'src',
  'main',
  'java',
  'id',
  'bargedraft',
  'survey'
);
const targetFile = path.join(targetDir, 'MainActivity.java');

const javaSource = `package id.bargedraft.survey;

import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private boolean bridgeRegistered = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onStart() {
        super.onStart();
        if (!bridgeRegistered && getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.addJavascriptInterface(new AndroidBridge(this, webView), "AndroidBridge");
            bridgeRegistered = true;
        }
    }

    public static class AndroidBridge {
        private final MainActivity activity;
        private final WebView webView;

        AndroidBridge(MainActivity activity, WebView webView) {
            this.activity = activity;
            this.webView = webView;
        }

        @JavascriptInterface
        public void printReport(final String jobName) {
            activity.runOnUiThread(() -> {
                try {
                    PrintManager printManager = (PrintManager) activity.getSystemService(Context.PRINT_SERVICE);
                    if (printManager == null) {
                        Toast.makeText(activity, "Layanan Print/PDF tidak tersedia di perangkat ini.", Toast.LENGTH_LONG).show();
                        return;
                    }
                    String safeName = (jobName == null || jobName.trim().isEmpty())
                        ? "BargeDraft_Survey_Report"
                        : jobName.trim();
                    PrintDocumentAdapter printAdapter = webView.createPrintDocumentAdapter(safeName);
                    PrintAttributes attributes = new PrintAttributes.Builder()
                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                        .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                        .build();
                    printManager.print(safeName, printAdapter, attributes);
                } catch (Exception e) {
                    Toast.makeText(activity, "Gagal membuka Export PDF: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void shareText(final String title, final String text) {
            activity.runOnUiThread(() -> {
                try {
                    Intent sendIntent = new Intent(Intent.ACTION_SEND);
                    sendIntent.setType("text/plain");
                    sendIntent.putExtra(Intent.EXTRA_SUBJECT, title == null ? "Draft Survey Report" : title);
                    sendIntent.putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
                    Intent shareIntent = Intent.createChooser(sendIntent, "Bagikan Ringkasan Draft Survey");
                    activity.startActivity(shareIntent);
                } catch (Exception e) {
                    Toast.makeText(activity, "Gagal membagikan teks: " + e.getMessage(), Toast.LENGTH_LONG).show();
                }
            });
        }
    }
}
`;

fs.mkdirSync(targetDir, { recursive: true });
fs.writeFileSync(targetFile, javaSource, 'utf8');
console.log('Patched MainActivity.java with native Android Print/PDF & Share bridges:', targetFile);
