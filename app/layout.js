import './globals.css';
import Link from 'next/link';

export const metadata = { title: '공정한 퀴즈 대회', description: '기말 과제: 공정한 온라인 퀴즈 대회 웹 앱' };

// 화면 아래 커밋 번호 7자리와 제출자(공고 2.6.9)
const SHA = (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || 'local00').slice(0, 7);

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>
        <header className="top"><Link href="/">공정한 퀴즈 대회</Link></header>
        <main>{children}</main>
        <footer className="foot">
          <span data-testid="build-sha">{SHA}</span>
          <span data-testid="submitter">1981 조서형</span>
        </footer>
      </body>
    </html>
  );
}
