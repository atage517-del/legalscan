# Legalscan

AIを活用した法務文書リスク分析Webアプリケーション。契約書等の法務文書をアップロードするだけで、Google Gemini AIがリスクを抽出し、サマリーと警告ポイントをわかりやすく提示します。

## 🛠 技術スタック・アーキテクチャ

- **Frontend**: Vanilla JavaScript (ES Modules), HTML5, CSS3 (Viteビルド)
- **Backend (API)**: Vercel Serverless Functions (`api/analyze.js`)
- **AI Engine**: Google Gemini API (`gemini-2.5-flash`)
- **File Parsers**: `pdfjs-dist` (PDF解析), `mammoth` (Word解析)
- **Hosting & CI/CD**: Vercel

## 🌟 主要実装機能

1. **AIリスク分析**: High (赤), Middle (黄), Low (緑) の3段階で直感的にリスクを提示。問題が全くない契約書の場合はポジティブなメッセージを返却するようプロンプトチューニング済み。
2. **ファイル解析**: ブラウザ上でPDFデータやWord文章を非同期でテキストとして抽出し、AIエンジンへ転送。
3. **セキュリティ**: APIキーの漏洩を防ぐため、フロントエンドからの直接リクエストを排除。`fetch('/api/analyze')` を経由してVercelのバックエンドサーバー上でAPIを実行する堅牢なアーキテクチャ。
4. **SEO最適化**: "legal scan", "check documents", "check law" を対象にOGPタグ、Title、メタディスクリプション、Twitter Cardを網羅済み。

## 💰 Google AdSense 連携設定

SPA（シングルページアプリケーション）の動的表示に対応した独自の再描画防止ロジック（`loadAd()`）を搭載しています。

- **現在の状態**: 開発・審査待機モード（プレースホルダー表示）
- **本番への切替方法**:
  Google AdSenseのサイト審査通過後、`main.js` ファイルの一番下にある以下のフラグを `true` に変更してGitHubにプッシュしてください。
  ```javascript
  const IS_ADSENSE_APPROVED = true; // ← ここをtrueにするだけで実広告に切り替わります
  ```

## 🚀 開発環境のセットアップ

🚨 **注意**: 現在のアプリはVercel Serverless Functions（APIフォルダ）を使用しているため、通常のViteコマンド(`npm run dev`)ではなく、**Vercelコマンド**を使用する必要があります。

1. **環境変数の用意**:
   プロジェクトの第一階層に `.env` ファイルが存在し、以下のキーが設定されていることを確認します（※ `VITE_` プレフィックスは不要になりました）。
   ```env
   GEMINI_API_KEY=AIzaSy...から始まるあなたのAPIキー
   ```

2. **ローカルサーバーの起動**:
   ```bash
   # npm install を実行後、以下のコマンドで起動します
   npx vercel dev
   ```

## 🤖 AIアシスタント（Agent）への引き継ぎ方法

今後、数週間後などにこのアプリの開発を再開する際、はじめから全容を説明する必要はありません。
新しいAIアシスタントに以下の1文を送るだけで、AIはこのREADMEを読んで過去のすべてを思い出し、完璧に状況を理解した上で開発を再開できます。

> **「Legalscanアプリの開発を再開します。まずはルートディレクトリにある `README.md` を読み込んで現在の仕様とアーキテクチャを理解してください。その上で、（〇〇を変更・追加してほしい）！」**
