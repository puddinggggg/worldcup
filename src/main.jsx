import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import styled, { createGlobalStyle } from 'styled-components';
import { Button, Input, Modal, Upload, message } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import * as XLSX from 'xlsx';

const { TextArea } = Input;

const GlobalStyle = createGlobalStyle`
  * { box-sizing: border-box; }
  body { margin: 0; background: #f5f7fb; color: #222; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
`;
const Wrap = styled.main`max-width: 920px; margin: 0 auto; padding: 48px 20px;`;
const Card = styled.section`background: #fff; border-radius: 22px; padding: 32px; box-shadow: 0 10px 35px rgba(0,0,0,.07);`;
const Title = styled.h1`margin: 0 0 10px; font-size: 32px;`;
const Desc = styled.p`margin: 0 0 28px; color: #667085; line-height: 1.6;`;
const Row = styled.div`display: flex; gap: 12px; flex-wrap: wrap; align-items: center;`;
const Space = styled.div`height: 18px;`;
const Match = styled.div`display: grid; grid-template-columns: 1fr 1fr; gap: 18px; @media (max-width: 700px){ grid-template-columns: 1fr; }`;
const Candidate = styled.button`
  min-height: 210px; padding: 28px; border: 2px solid #e5e7eb; border-radius: 22px; background: #fff;
  font-size: 28px; font-weight: 800; cursor: pointer; transition: .15s;
  &:hover { border-color: #1677ff; transform: translateY(-2px); box-shadow: 0 10px 24px rgba(22,119,255,.12); }
`;
const Badge = styled.div`display: inline-flex; margin-bottom: 18px; padding: 8px 12px; border-radius: 999px; background: #eef4ff; color: #175cd3; font-weight: 700;`;
const Winner = styled.div`padding: 42px 24px; text-align: center; border-radius: 22px; background: linear-gradient(135deg,#f8fbff,#eef4ff);`;

const cleanList = (text) => [...new Set(text.split(',').map(v => v.trim()).filter(Boolean))];
const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
const nextPow2 = (n) => 2 ** Math.ceil(Math.log2(Math.max(1, n)));
const roundName = (size) => size === 2 ? '결승' : `${size}강`;

function readExcel(file, onDone) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false });
    const values = rows.flat().map(v => String(v ?? '').trim()).filter(Boolean);
    const list = values[0] === '후보' ? values.slice(1) : values;
    onDone([...new Set(list)].join(', '));
  };
  reader.readAsArrayBuffer(file);
}

function App() {
  const [step, setStep] = useState(1);
  const [topic, setTopic] = useState('');
  const [text, setText] = useState('');
  const [game, setGame] = useState(null);

  const candidates = useMemo(() => cleanList(text), [text]);

  const startGame = () => {
    const list = candidates;
    if (list.length < 2) return message.warning('후보를 2개 이상 입력해주세요.');
    const total = nextPow2(list.length);
    const byes = total - list.length;
    Modal.confirm({
      title: `${topic || '이상형 월드컵'}을 시작할까요?`,
      content: `후보 ${list.length}개로 진행합니다. ${byes ? `부족한 ${byes}자리는 부전승으로 처리됩니다.` : '부전승 없이 진행됩니다.'}`,
      okText: '시작하기', cancelText: '취소',
      onOk: () => {
        const slots = shuffle([...list, ...Array(byes).fill(null)]);
        setGame({ round: total, queue: slots, next: [], pair: slots.slice(0, 2), matchNo: 1, winner: null });
        setStep(3);
      }
    });
  };

  const choose = (selected) => {
    const nextWinners = [...game.next, selected];
    const rest = game.queue.slice(2);
    if (rest.length) {
      setGame({ ...game, queue: rest, next: nextWinners, pair: rest.slice(0, 2), matchNo: game.matchNo + 1 });
      return;
    }
    if (nextWinners.length === 1) return setGame({ ...game, winner: nextWinners[0] });
    const queue = shuffle(nextWinners);
    setGame({ round: queue.length, queue, next: [], pair: queue.slice(0, 2), matchNo: 1, winner: null });
  };

  if (step === 1) return <Page title="이상형 월드컵 만들기" desc="먼저 월드컵 주제를 입력해주세요.">
    <Input size="large" placeholder="예: 최애 음식 월드컵" value={topic} onChange={e => setTopic(e.target.value)} onPressEnter={() => topic.trim() && setStep(2)} />
    <Space /><Button type="primary" size="large" onClick={() => topic.trim() ? setStep(2) : message.warning('주제를 입력해주세요.')}>다음</Button>
  </Page>;

  if (step === 2) return <Page title={topic} desc="엑셀 파일을 업로드하거나 후보를 쉼표(,)로 구분해 직접 입력해주세요. 업로드 후에도 textarea에서 수정할 수 있습니다.">
    <Row>
      <Upload accept=".xlsx,.xls,.csv" showUploadList={false} beforeUpload={(file) => { readExcel(file, setText); return false; }}>
        <Button icon={<UploadOutlined />}>Excel 업로드</Button>
      </Upload>
      <span>현재 후보 {candidates.length}개</span>
    </Row>
    <Space />
    <TextArea rows={10} placeholder="A, B, C, D" value={text} onChange={e => setText(e.target.value)} />
    <Space />
    <Row><Button onClick={() => setStep(1)}>이전</Button><Button type="primary" onClick={startGame}>시작하기</Button></Row>
  </Page>;

  const [a, b] = game.pair;
  if (game.winner) return <Page title={topic} desc="최종 우승자가 결정되었습니다.">
    <Winner><Badge>WINNER</Badge><Title>{game.winner}</Title><Button type="primary" onClick={() => { setGame(null); setStep(2); }}>다시하기</Button></Winner>
  </Page>;

  if (!a || !b) setTimeout(() => choose(a || b), 0);
  return <Page title={topic} desc="더 마음에 드는 후보를 선택해주세요.">
    <Badge>{roundName(game.round)} · {game.matchNo}/{game.round / 2}</Badge>
    {a && b ? <Match><Candidate onClick={() => choose(a)}>{a}</Candidate><Candidate onClick={() => choose(b)}>{b}</Candidate></Match> : <Desc>부전승 처리 중입니다.</Desc>}
  </Page>;
}

function Page({ title, desc, children }) {
  return <><GlobalStyle /><Wrap><Card><Title>{title}</Title><Desc>{desc}</Desc>{children}</Card></Wrap></>;
}

createRoot(document.getElementById('root')).render(<App />);
