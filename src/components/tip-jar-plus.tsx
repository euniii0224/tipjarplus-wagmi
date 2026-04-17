'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  useAccount,
  useConnect,
  useDisconnect,
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
} from 'wagmi'
import { injected } from 'wagmi/connectors'
import { formatEther, parseEther } from 'viem'
import { contractAbi, contractAddress } from '../contract'

type TipItem = {
  tipper: `0x${string}`
  amount: bigint
  message: string
  timestamp: bigint
}

function shortAddress(address: string) {
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

function formatDate(timestamp: bigint) {
  return new Date(Number(timestamp) * 1000).toLocaleString('ko-KR')
}

export default function TipJarPlus() {
  const { address, isConnected, chain } = useAccount()
  const { connect } = useConnect()
  const { disconnect } = useDisconnect()

  const [message, setMessage] = useState('')
  const [amount, setAmount] = useState('')

  const { data: ownerData, refetch: refetchOwner } = useReadContract({
    address: contractAddress as `0x${string}`,
    abi: contractAbi,
    functionName: 'owner',
  })

  const { data: balanceData, refetch: refetchBalance } = useReadContract({
    address: contractAddress as `0x${string}`,
    abi: contractAbi,
    functionName: 'getBalance',
  })

  const { data: tipsCountData, refetch: refetchTipsCount } = useReadContract({
    address: contractAddress as `0x${string}`,
    abi: contractAbi,
    functionName: 'getTipsCount',
  })

  const { data: allTipsData, refetch: refetchAllTips } = useReadContract({
    address: contractAddress as `0x${string}`,
    abi: contractAbi,
    functionName: 'getAllTips',
  })

  const { data: myTotalTippedData, refetch: refetchMyTotalTipped } =
    useReadContract({
      address: contractAddress as `0x${string}`,
      abi: contractAbi,
      functionName: 'getTotalTippedBy',
      args: address ? [address] : undefined,
      query: {
        enabled: !!address,
      },
    })

  const {
    writeContract,
    data: hash,
    isPending,
    error,
    reset,
  } = useWriteContract()

  const { isLoading: isConfirming, isSuccess: isConfirmed } =
    useWaitForTransactionReceipt({
      hash,
    })

  const ownerAddress = ownerData as string | undefined
  const contractBalance = balanceData as bigint | undefined
  const tipsCount = tipsCountData as bigint | undefined
  const myTotalTipped = myTotalTippedData as bigint | undefined

  const tips = useMemo(() => {
    return ((allTipsData as TipItem[] | undefined) ?? []).slice().reverse()
  }, [allTipsData])

  const isOwner =
    !!address &&
    !!ownerAddress &&
    address.toLowerCase() === ownerAddress.toLowerCase()

  const refetchAll = async () => {
    await Promise.all([
      refetchOwner(),
      refetchBalance(),
      refetchTipsCount(),
      refetchAllTips(),
      refetchMyTotalTipped(),
    ])
  }

  useEffect(() => {
    if (isConfirmed) {
      refetchAll()
      setMessage('')
      setAmount('')
    }
  }, [isConfirmed])

  const handleTip = () => {
    if (!isConnected) {
      alert('먼저 지갑을 연결하세요.')
      return
    }

    if (!message.trim()) {
      alert('메시지를 입력하세요.')
      return
    }

    if (!amount.trim()) {
      alert('팁 금액을 입력하세요.')
      return
    }

    try {
      reset()
      writeContract({
        address: contractAddress as `0x${string}`,
        abi: contractAbi,
        functionName: 'tip',
        args: [message],
        value: parseEther(amount),
      })
    } catch (err) {
      console.error(err)
    }
  }

  const handleWithdraw = () => {
    if (!isOwner) {
      alert('소유자 계정만 인출할 수 있습니다.')
      return
    }

    try {
      reset()
      writeContract({
        address: contractAddress as `0x${string}`,
        abi: contractAbi,
        functionName: 'withdrawTips',
      })
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <h1 style={styles.title}>TipJar</h1>

        <p style={styles.subtitle}>
          Sepolia 테스트넷 · {shortAddress(contractAddress)}
        </p>

        <section style={styles.panel}>
          <button
            style={styles.primaryButton}
            onClick={() =>
              isConnected ? disconnect() : connect({ connector: injected() })
            }
          >
            {isConnected ? '지갑 연결 해제' : '지갑 연결'}
          </button>

          {isConnected && (
            <div style={styles.metaBox}>
              <div style={styles.metaRow}>
                <span style={styles.metaLabel}>연결 주소</span>
                <span style={styles.metaValue}>{shortAddress(address!)}</span>
              </div>
              <div style={styles.metaRow}>
                <span style={styles.metaLabel}>네트워크</span>
                <span style={styles.metaValue}>
                  {chain?.name ?? '알 수 없음'}
                </span>
              </div>
            </div>
          )}
        </section>

        <section style={styles.panel}>
          <div style={styles.infoBlock}>
            <div style={styles.label}>팁 잔고</div>
            <div style={styles.value}>
              {contractBalance !== undefined
                ? `${formatEther(contractBalance)} ETH`
                : '불러오는 중…'}
            </div>
          </div>

          <div style={styles.infoBlock}>
            <div style={styles.label}>소유자</div>
            <div style={styles.value}>
              {ownerAddress ? shortAddress(ownerAddress) : '…'}
            </div>
          </div>

          <div style={styles.infoBlock}>
            <div style={styles.label}>총 팁 횟수</div>
            <div style={styles.value}>
              {tipsCount !== undefined ? tipsCount.toString() : '불러오는 중…'}
            </div>
          </div>

          <button style={styles.ghostButton} onClick={refetchAll}>
            새로고침
          </button>
        </section>

        <section style={styles.panel}>
          <div style={styles.label}>팁 메시지</div>
          <input
            style={styles.input}
            type="text"
            placeholder="메시지를 입력하세요"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />

          <div style={{ ...styles.label, marginTop: 18 }}>팁 금액 (ETH)</div>
          <div style={styles.inlineForm}>
            <input
              style={styles.inputInline}
              type="text"
              placeholder="0.001"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <button
              style={styles.primaryButton}
              onClick={handleTip}
              disabled={!isConnected || isPending || isConfirming}
            >
              {isPending || isConfirming ? '전송 중...' : '팁 보내기'}
            </button>
          </div>
        </section>

        <section style={styles.panel}>
          <div style={styles.sectionTitle}>내 후원 정보</div>
          <div style={styles.infoBlock}>
            <div style={styles.label}>내 주소</div>
            <div style={styles.value}>
              {address ? shortAddress(address) : '지갑 미연결'}
            </div>
          </div>
          <div style={styles.infoBlock}>
            <div style={styles.label}>내 누적 팁</div>
            <div style={styles.value}>
              {myTotalTipped !== undefined
                ? `${formatEther(myTotalTipped)} ETH`
                : '지갑 연결 후 확인 가능'}
            </div>
          </div>
        </section>

        <section style={styles.panel}>
          <div style={styles.sectionTitle}>전체 팁 목록</div>

          {tips.length === 0 ? (
            <p style={styles.emptyText}>아직 팁 기록이 없습니다.</p>
          ) : (
            <div style={styles.tipList}>
              {tips.map((tip, index) => (
                <div
                  key={`${tip.tipper}-${tip.timestamp}-${index}`}
                  style={styles.tipCard}
                >
                  <div style={styles.tipHeader}>
                    <span style={styles.tipAddress}>
                      {shortAddress(tip.tipper)}
                    </span>
                    <span style={styles.tipAmount}>
                      {formatEther(tip.amount)} ETH
                    </span>
                  </div>
                  <p style={styles.tipMessage}>{tip.message}</p>
                  <p style={styles.tipTime}>{formatDate(tip.timestamp)}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={styles.panel}>
          <div style={styles.sectionTitle}>소유자 기능</div>
          <button
            style={styles.primaryButton}
            onClick={handleWithdraw}
            disabled={!isConnected || !isOwner || isPending || isConfirming}
          >
            전체 팁 인출
          </button>
          {!isOwner && (
            <p style={styles.helperText}>
              소유자 계정으로 연결해야 인출할 수 있습니다.
            </p>
          )}
        </section>

        {hash && (
          <section style={styles.statusPanel}>
            <div style={styles.sectionTitle}>트랜잭션 상태</div>
            <p style={styles.statusText}>Tx Hash: {hash}</p>
            {isConfirming && (
              <p style={styles.statusText}>트랜잭션 확인 중...</p>
            )}
            {isConfirmed && (
              <p style={styles.statusSuccess}>트랜잭션이 완료되었습니다.</p>
            )}
          </section>
        )}

        {error && (
          <section style={styles.errorPanel}>
            <div style={styles.sectionTitle}>오류</div>
            <p style={styles.errorText}>{error.message}</p>
          </section>
        )}
      </div>
    </main>
  )
}

const styles: { [key: string]: React.CSSProperties } = {
  page: {
    minHeight: '100vh',
    background: '#ffffff',
    color: '#111111',
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans KR", sans-serif',
    padding: '56px 20px',
  },
  container: {
    maxWidth: '640px',
    margin: '0 auto',
  },
  title: {
    fontSize: '40px',
    fontWeight: 700,
    lineHeight: 1.1,
    margin: 0,
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
    color: '#666',
    fontSize: '15px',
    marginTop: '10px',
    marginBottom: '28px',
  },
  panel: {
    border: '1px solid #e7e7e7',
    borderRadius: '16px',
    padding: '20px',
    marginBottom: '16px',
    background: '#fff',
  },
  statusPanel: {
    border: '1px solid #d7e8ff',
    borderRadius: '16px',
    padding: '20px',
    marginBottom: '16px',
    background: '#f7fbff',
  },
  errorPanel: {
    border: '1px solid #f3c7c7',
    borderRadius: '16px',
    padding: '20px',
    background: '#fff7f7',
  },
  sectionTitle: {
    fontSize: '18px',
    fontWeight: 700,
    marginBottom: '14px',
  },
  label: {
    fontSize: '14px',
    color: '#666',
    marginBottom: '8px',
  },
  value: {
    fontSize: '18px',
    fontWeight: 600,
    color: '#111',
    wordBreak: 'break-all',
  },
  infoBlock: {
    marginBottom: '18px',
  },
  input: {
    width: '100%',
    height: '46px',
    border: '1px solid #dcdcdc',
    borderRadius: '12px',
    padding: '0 14px',
    fontSize: '15px',
    outline: 'none',
    boxSizing: 'border-box',
  },
  inlineForm: {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  inputInline: {
    flex: 1,
    minWidth: '180px',
    height: '46px',
    border: '1px solid #dcdcdc',
    borderRadius: '12px',
    padding: '0 14px',
    fontSize: '15px',
    outline: 'none',
    boxSizing: 'border-box',
  },
  primaryButton: {
    height: '46px',
    padding: '0 18px',
    border: 'none',
    borderRadius: '12px',
    background: '#111',
    color: '#fff',
    fontSize: '15px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  ghostButton: {
    height: '40px',
    padding: '0 14px',
    border: '1px solid #d8d8d8',
    borderRadius: '10px',
    background: '#fff',
    color: '#111',
    fontSize: '14px',
    cursor: 'pointer',
  },
  metaBox: {
    marginTop: '16px',
    display: 'grid',
    gap: '10px',
  },
  metaRow: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '12px',
    paddingBottom: '8px',
    borderBottom: '1px solid #f0f0f0',
  },
  metaLabel: {
    fontSize: '14px',
    color: '#666',
  },
  metaValue: {
    fontSize: '14px',
    color: '#111',
    fontWeight: 600,
    wordBreak: 'break-all',
  },
  helperText: {
    marginTop: '10px',
    color: '#777',
    fontSize: '14px',
  },
  emptyText: {
    margin: 0,
    color: '#777',
    fontSize: '15px',
  },
  tipList: {
    display: 'grid',
    gap: '12px',
  },
  tipCard: {
    border: '1px solid #ececec',
    borderRadius: '14px',
    padding: '14px',
    background: '#fafafa',
  },
  tipHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '10px',
    flexWrap: 'wrap',
  },
  tipAddress: {
    fontSize: '14px',
    fontWeight: 600,
    color: '#222',
  },
  tipAmount: {
    fontSize: '14px',
    fontWeight: 700,
    color: '#111',
  },
  tipMessage: {
    fontSize: '15px',
    color: '#222',
    margin: '0 0 8px 0',
    lineHeight: 1.5,
    wordBreak: 'break-word',
  },
  tipTime: {
    fontSize: '13px',
    color: '#777',
    margin: 0,
  },
  statusText: {
    fontSize: '14px',
    color: '#333',
    wordBreak: 'break-all',
  },
  statusSuccess: {
    fontSize: '14px',
    color: '#0b6b2b',
    fontWeight: 600,
  },
  errorText: {
    fontSize: '14px',
    color: '#b42318',
    wordBreak: 'break-word',
    margin: 0,
  },
}
